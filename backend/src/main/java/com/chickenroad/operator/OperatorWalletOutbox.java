package com.chickenroad.operator;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Durable retry queue (outbox pattern) persisted in MongoDB collection "operator_outbox":
 * handles Direct B2B CREDIT/ROLLBACK AND Operations 2052 OPERATIONS_TRANSFER (wins & ttype=2 refunds).
 */
@Service
public class OperatorWalletOutbox {

    private static final Logger log = LoggerFactory.getLogger(OperatorWalletOutbox.class);
    private static final String COLLECTION = "operator_outbox";
    private static final Duration MAX_BACKOFF = Duration.ofMinutes(10);

    public enum Kind { CREDIT, ROLLBACK, OPERATIONS_TRANSFER }

    public record OutboxEntry(
            String id,
            Kind kind,
            OperatorRegistry.PlayerRef player,
            String transactionId,
            BigDecimal amount,
            String gameId,
            String type,
            String description,
            String reason,
            // Operations 2052 extra fields (null for direct B2B entries)
            String providerSessionToken,
            String partnerCode,
            String userId,
            String gid,
            BigDecimal betAmount,
            BigDecimal winAmount,
            String gameType,
            int ttype,
            String roundId,
            int attempts,
            Instant nextAttemptAt,
            boolean done,
            Instant createdAt
    ) {
        OutboxEntry withRetry(int nextAttempts, Instant nextAt) {
            return new OutboxEntry(id, kind, player, transactionId, amount, gameId, type, description, reason,
                    providerSessionToken, partnerCode, userId, gid, betAmount, winAmount, gameType, ttype, roundId,
                    nextAttempts, nextAt, false, createdAt);
        }

        OutboxEntry markDone() {
            return new OutboxEntry(id, kind, player, transactionId, amount, gameId, type, description, reason,
                    providerSessionToken, partnerCode, userId, gid, betAmount, winAmount, gameType, ttype, roundId,
                    attempts + 1, nextAttemptAt, true, createdAt);
        }
    }

    private final OperatorWalletClient client;
    private OperationsWalletClient operationsClient;
    private ProviderSessionStore sessionStore;
    private MongoTemplate mongo;
    private final Map<String, OutboxEntry> entries = new ConcurrentHashMap<>();

    public OperatorWalletOutbox(OperatorWalletClient client) {
        this.client = client;
    }

    @Autowired(required = false)
    public void setOperationsClient(OperationsWalletClient operationsClient) {
        this.operationsClient = operationsClient;
    }

    @Autowired(required = false)
    public void setSessionStore(ProviderSessionStore sessionStore) {
        this.sessionStore = sessionStore;
    }

    @Autowired(required = false)
    public void setMongoTemplate(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public void enqueue(Kind kind, OperatorRegistry.PlayerRef player, String transactionId,
                        BigDecimal amount, String gameId, String type, String description, String reason) {
        String id = kind.name() + ":" + transactionId;
        OutboxEntry entry = new OutboxEntry(
                id, kind, player, transactionId, amount, gameId, type, description, reason,
                null, player.operatorId(), null, null, BigDecimal.ZERO, amount, null, 0, gameId,
                0, Instant.now().plusSeconds(5), false, Instant.now()
        );
        if (entries.putIfAbsent(id, entry) == null) {
            save(entry);
            log.warn("[Outbox] Queued {} {} for {} (amount={}, reason={})",
                    kind, transactionId, player.operatorId(), amount, reason);
        }
    }

    public void enqueueOperationsTransfer(
            OperatorRegistry.PlayerRef player,
            ProviderSessionStore.ProviderSession session,
            String tranid,
            BigDecimal betAmount,
            BigDecimal winAmount,
            String gameType,
            int ttype,
            String roundId,
            String ledgerType,
            String description,
            String reason
    ) {
        BigDecimal total = ttype == OperationsWalletClient.TTYPE_REFUND
                ? (betAmount != null ? betAmount : BigDecimal.ZERO)
                : (winAmount != null ? winAmount : BigDecimal.ZERO);
        String id = Kind.OPERATIONS_TRANSFER.name() + ":" + tranid;
        OutboxEntry entry = new OutboxEntry(
                id, Kind.OPERATIONS_TRANSFER, player, tranid, total, roundId, ledgerType, description, reason,
                session != null ? session.sessionToken() : null,
                session != null ? session.partnerCode() : player.operatorId(),
                session != null ? session.userId() : null,
                session != null ? session.gid() : null,
                betAmount != null ? betAmount : BigDecimal.ZERO,
                winAmount != null ? winAmount : BigDecimal.ZERO,
                gameType,
                ttype,
                roundId,
                0,
                Instant.now().plusSeconds(5),
                false,
                Instant.now()
        );
        if (entries.putIfAbsent(id, entry) == null) {
            save(entry);
            log.warn("[Outbox] Queued OPERATIONS_TRANSFER tranid={} ttype={} bet={} win={} ({})",
                    tranid, ttype, entry.betAmount(), entry.winAmount(), reason);
        }
    }

    @Scheduled(fixedDelay = 5000)
    public void processPending() {
        Instant now = Instant.now();
        List<OutboxEntry> due;
        if (mongo != null) {
            try {
                List<Document> docs = mongo.find(
                        Query.query(Criteria.where("done").is(false).and("nextAttemptAt").lte(Date.from(now))),
                        Document.class, COLLECTION
                );
                due = docs.stream().map(this::fromDoc).toList();
            } catch (Exception e) {
                log.warn("[Outbox] Mongo poll fallback: {}", e.getMessage());
                due = dueInMemory(now);
            }
        } else {
            due = dueInMemory(now);
        }

        for (OutboxEntry entry : due) {
            if (entry.kind() == Kind.OPERATIONS_TRANSFER) {
                deliverOperations(entry);
            } else {
                deliverDirect(entry);
            }
        }
    }

    private void deliverDirect(OutboxEntry entry) {
        try {
            OperatorWalletClient.Reply reply = entry.kind() == Kind.CREDIT
                    ? client.credit(entry.player(), entry.transactionId(), entry.amount(),
                            entry.gameId(), entry.type(), entry.description())
                    : client.rollback(entry.player(), entry.transactionId(), entry.amount(), entry.gameId());
            if (reply.ok()) {
                OutboxEntry done = entry.markDone();
                entries.put(entry.id(), done);
                save(done);
                log.info("[Outbox] Delivered {} {} for {} (balance={})",
                        entry.kind(), entry.transactionId(), entry.player().operatorId(), reply.balance());
                return;
            }
            scheduleBackoff(entry, "operator returned " + reply.status());
        } catch (OperatorWalletException e) {
            scheduleBackoff(entry, e.getMessage());
        }
    }

    private void deliverOperations(OutboxEntry entry) {
        if (operationsClient == null || !operationsClient.isConfigured()) {
            scheduleBackoff(entry, "OperationsWalletClient not configured");
            return;
        }
        ProviderSessionStore.ProviderSession live = sessionStore != null
                ? sessionStore.find(entry.player().playerId()).orElse(null)
                : null;
        String token = nonBlank(entry.providerSessionToken(), live != null ? live.sessionToken() : null);
        String partner = nonBlank(entry.partnerCode(), live != null ? live.partnerCode() : entry.player().operatorId());
        String userId = nonBlank(entry.userId(), live != null ? live.userId() : null);
        String gid = nonBlank(entry.gid(), live != null ? live.gid() : null);

        try {
            OperationsWalletClient.Reply reply = operationsClient.creditTransfer(
                    new OperationsWalletClient.TransferRequest(
                            token, partner, userId, gid,
                            entry.betAmount(), entry.winAmount(),
                            nonBlank(entry.gameType(), OperationsWalletClient.GAME_TYPE_SPIN),
                            entry.transactionId(),
                            entry.ttype() > 0 ? entry.ttype() : OperationsWalletClient.TTYPE_PLAY,
                            nonBlank(entry.roundId(), entry.gameId())
                    )
            );
            if (reply.ok()) {
                OutboxEntry done = entry.markDone();
                entries.put(entry.id(), done);
                save(done);
                log.info("[Outbox] Delivered OPERATIONS_TRANSFER tranid={} (balance={})",
                        entry.transactionId(), reply.balance());
                return;
            }
            scheduleBackoff(entry, reply.rawMessage() != null ? reply.rawMessage() : "Operations returned failure");
        } catch (OperatorWalletException e) {
            scheduleBackoff(entry, e.getMessage());
        }
    }

    public List<OutboxEntry> getPending() {
        return entries.values().stream().filter(e -> !e.done()).toList();
    }

    public List<OutboxEntry> listAll(int limit) {
        Map<String, OutboxEntry> merged = new java.util.LinkedHashMap<>(entries);
        if (mongo != null) {
            try {
                Query q = new Query()
                        .with(org.springframework.data.domain.Sort.by(
                                org.springframework.data.domain.Sort.Direction.DESC, "createdAt"))
                        .limit(Math.max(1, limit));
                for (Document d : mongo.find(q, Document.class, COLLECTION)) {
                    OutboxEntry e = fromDoc(d);
                    merged.putIfAbsent(e.id(), e);
                }
            } catch (Exception ex) {
                log.warn("[Outbox] Failed to load outbox entries from Mongo: {}", ex.getMessage());
            }
        }
        return merged.values().stream()
                .sorted(java.util.Comparator.comparing(OutboxEntry::createdAt).reversed())
                .limit(Math.max(1, limit))
                .toList();
    }

    public java.util.Optional<OutboxEntry> retryNow(String id) {
        OutboxEntry entry = entries.get(id);
        if (entry == null && mongo != null) {
            try {
                Document d = mongo.findById(id, Document.class, COLLECTION);
                if (d != null) {
                    entry = fromDoc(d);
                    entries.put(entry.id(), entry);
                }
            } catch (Exception ex) {
                log.warn("[Outbox] Failed to find outbox {} for manual retry: {}", id, ex.getMessage());
            }
        }
        if (entry == null) {
            return java.util.Optional.empty();
        }
        if (!entry.done()) {
            if (entry.kind() == Kind.OPERATIONS_TRANSFER) {
                deliverOperations(entry);
            } else {
                deliverDirect(entry);
            }
        }
        return java.util.Optional.ofNullable(entries.get(id));
    }

    private List<OutboxEntry> dueInMemory(Instant now) {
        return entries.values().stream()
                .filter(e -> !e.done() && !e.nextAttemptAt().isAfter(now))
                .toList();
    }

    private void scheduleBackoff(OutboxEntry entry, String reason) {
        int nextAttempts = entry.attempts() + 1;
        long delaySeconds = Math.min(MAX_BACKOFF.toSeconds(), 5L << Math.min(nextAttempts, 7));
        OutboxEntry updated = entry.withRetry(nextAttempts, Instant.now().plusSeconds(delaySeconds));
        entries.put(entry.id(), updated);
        save(updated);
        log.warn("[Outbox] Retry #{} scheduled in {}s for {} {} ({})",
                nextAttempts, delaySeconds, entry.kind(), entry.transactionId(), reason);
    }

    private void save(OutboxEntry e) {
        if (mongo == null) return;
        try {
            Document doc = new Document("_id", e.id())
                    .append("kind", e.kind().name())
                    .append("playerId", e.player().playerId())
                    .append("operatorId", e.player().operatorId())
                    .append("externalId", e.player().externalId())
                    .append("displayName", e.player().displayName())
                    .append("transactionId", e.transactionId())
                    .append("amount", e.amount().toPlainString())
                    .append("gameId", e.gameId())
                    .append("type", e.type())
                    .append("description", e.description())
                    .append("reason", e.reason())
                    .append("providerSessionToken", e.providerSessionToken())
                    .append("partnerCode", e.partnerCode())
                    .append("userId", e.userId())
                    .append("gid", e.gid())
                    .append("betAmount", e.betAmount() != null ? e.betAmount().toPlainString() : "0")
                    .append("winAmount", e.winAmount() != null ? e.winAmount().toPlainString() : "0")
                    .append("gameType", e.gameType())
                    .append("ttype", e.ttype())
                    .append("roundId", e.roundId())
                    .append("attempts", e.attempts())
                    .append("nextAttemptAt", Date.from(e.nextAttemptAt()))
                    .append("done", e.done())
                    .append("createdAt", Date.from(e.createdAt()));
            mongo.save(doc, COLLECTION);
        } catch (Exception ex) {
            log.warn("[Outbox] Failed to persist {}: {}", e.id(), ex.getMessage());
        }
    }

    private OutboxEntry fromDoc(Document d) {
        return new OutboxEntry(
                d.getString("_id"),
                Kind.valueOf(d.getString("kind")),
                new OperatorRegistry.PlayerRef(
                        d.getString("playerId"),
                        d.getString("operatorId"),
                        d.getString("externalId"),
                        d.getString("displayName")
                ),
                d.getString("transactionId"),
                new BigDecimal(d.getString("amount")),
                d.getString("gameId"),
                d.getString("type"),
                d.getString("description"),
                d.getString("reason"),
                d.getString("providerSessionToken"),
                d.getString("partnerCode"),
                d.getString("userId"),
                d.getString("gid"),
                d.getString("betAmount") != null ? new BigDecimal(d.getString("betAmount")) : BigDecimal.ZERO,
                d.getString("winAmount") != null ? new BigDecimal(d.getString("winAmount")) : BigDecimal.ZERO,
                d.getString("gameType"),
                d.getInteger("ttype", 0),
                d.getString("roundId"),
                d.getInteger("attempts", 0),
                d.getDate("nextAttemptAt").toInstant(),
                Boolean.TRUE.equals(d.getBoolean("done")),
                d.getDate("createdAt").toInstant()
        );
    }

    private static String nonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a.trim();
        if (b != null && !b.isBlank()) return b.trim();
        return null;
    }
}
