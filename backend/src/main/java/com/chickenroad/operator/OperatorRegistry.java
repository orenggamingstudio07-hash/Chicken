package com.chickenroad.operator;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * Operator store and opaque player ID registry backed by MongoDB Atlas ("chicken" database:
 * collections "operators" and "operator_players"). Falls back cleanly to in-memory in unit tests.
 */
@Service
public class OperatorRegistry {

    private static final Logger log = LoggerFactory.getLogger(OperatorRegistry.class);
    private static final String OPERATORS_COL = "operators";
    private static final String PLAYERS_COL = "operator_players";

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final HexFormat HEX = HexFormat.of();
    private static final Pattern OPERATOR_ID = Pattern.compile("[a-z0-9_-]{2,32}");
    private static final Pattern EXTERNAL_ID = Pattern.compile("[A-Za-z0-9_.@:-]{1,64}");

    public record PlayerRef(String playerId, String operatorId, String externalId, String displayName) {}

    private MongoTemplate mongo;
    private final Map<String, OperatorRecord> operators = new ConcurrentHashMap<>();
    private final Map<String, PlayerRef> playersByInternalId = new ConcurrentHashMap<>();
    private final Map<String, String> internalIdByExternalKey = new ConcurrentHashMap<>();

    @Autowired(required = false)
    public void setMongoTemplate(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public OperatorRecord create(String id, String name, String walletUrl, String cashierUrl) {
        String cleanId = normalizeId(id);
        if (find(cleanId).isPresent()) {
            throw new IllegalArgumentException("Operator already exists: " + cleanId);
        }
        String cleanName = requireName(name);
        String cleanWalletUrl = requireUrl(walletUrl, "walletUrl");
        String cleanCashierUrl = optionalUrl(cashierUrl, "cashierUrl");
        Instant now = Instant.now();
        OperatorRecord record = new OperatorRecord(
                cleanId, cleanName, generateSecret(), cleanWalletUrl, cleanCashierUrl, true, now, now
        );
        saveOperator(record);
        return record;
    }

    public OperatorRecord registerOrUpdateSystemOperator(String id, String name, String secret,
                                                         String walletUrl, String cashierUrl) {
        String cleanId = normalizeId(id);
        Instant now = Instant.now();
        OperatorRecord record = new OperatorRecord(
                cleanId, requireName(name), secret, stripTrailingSlash(walletUrl),
                stripTrailingSlash(cashierUrl), true, now, now
        );
        saveOperator(record);
        return record;
    }

    public Optional<OperatorRecord> update(String id, String name, String walletUrl, String cashierUrl, Boolean enabled) {
        Optional<OperatorRecord> found = find(id);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        OperatorRecord record = found.get();
        synchronized (record) {
            if (name != null && !name.isBlank()) record.setName(requireName(name));
            if (walletUrl != null && !walletUrl.isBlank()) record.setWalletUrl(requireUrl(walletUrl, "walletUrl"));
            if (cashierUrl != null) record.setCashierUrl(optionalUrl(cashierUrl, "cashierUrl"));
            if (enabled != null) record.setEnabled(enabled);
            record.setUpdatedAt(Instant.now());
            saveOperator(record);
        }
        return Optional.of(record);
    }

    public Optional<OperatorRecord> rotateSecret(String id) {
        Optional<OperatorRecord> found = find(id);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        OperatorRecord record = found.get();
        synchronized (record) {
            record.setSecret(generateSecret());
            record.setUpdatedAt(Instant.now());
            saveOperator(record);
        }
        return Optional.of(record);
    }

    public List<OperatorRecord> list() {
        if (mongo != null) {
            try {
                List<Document> docs = mongo.findAll(Document.class, OPERATORS_COL);
                for (Document d : docs) {
                    OperatorRecord rec = fromOperatorDoc(d);
                    operators.put(rec.getId(), rec);
                }
            } catch (Exception e) {
                log.warn("[OperatorRegistry] Mongo list fallback: {}", e.getMessage());
            }
        }
        return operators.values().stream()
                .sorted(Comparator.comparing(OperatorRecord::getId))
                .toList();
    }

    public Optional<OperatorRecord> find(String id) {
        String key = normalizeIdOrNull(id);
        if (key == null) return Optional.empty();
        OperatorRecord cached = operators.get(key);
        if (cached != null) return Optional.of(cached);

        if (mongo != null) {
            try {
                Document doc = mongo.findById(key, Document.class, OPERATORS_COL);
                if (doc != null) {
                    OperatorRecord rec = fromOperatorDoc(doc);
                    operators.put(rec.getId(), rec);
                    return Optional.of(rec);
                }
            } catch (Exception e) {
                log.warn("[OperatorRegistry] Mongo find failed for {}: {}", key, e.getMessage());
            }
        }
        return Optional.empty();
    }

    public Optional<OperatorRecord> findEnabled(String id) {
        return find(id).filter(OperatorRecord::isEnabled);
    }

    public PlayerRef resolveOrCreatePlayer(String operatorId, String externalId, String displayName) {
        String cleanOp = normalizeId(operatorId);
        if (externalId == null || !EXTERNAL_ID.matcher(externalId.trim()).matches()) {
            throw new IllegalArgumentException("Invalid playerId (1-64 chars: A-Z a-z 0-9 _ . @ : -)");
        }
        String cleanExt = externalId.trim();
        String cleanDisplay = sanitizeDisplayName(displayName, cleanExt);
        String extKey = cleanOp + "::" + cleanExt;

        String playerId = internalIdByExternalKey.get(extKey);
        if (playerId == null && mongo != null) {
            try {
                Document existing = mongo.findOne(
                        Query.query(Criteria.where("extKey").is(extKey)),
                        Document.class, PLAYERS_COL
                );
                if (existing != null) {
                    playerId = existing.getString("_id");
                    internalIdByExternalKey.put(extKey, playerId);
                }
            } catch (Exception e) {
                log.warn("[OperatorRegistry] Mongo player lookup failed: {}", e.getMessage());
            }
        }

        if (playerId == null) {
            byte[] bytes = new byte[8];
            RANDOM.nextBytes(bytes);
            playerId = "P_" + HEX.formatHex(bytes);
            internalIdByExternalKey.put(extKey, playerId);
        }

        PlayerRef ref = new PlayerRef(playerId, cleanOp, cleanExt, cleanDisplay);
        playersByInternalId.put(playerId, ref);
        savePlayer(ref, extKey);
        return ref;
    }

    public Optional<PlayerRef> findPlayer(String internalPlayerId) {
        if (internalPlayerId == null) return Optional.empty();
        PlayerRef cached = playersByInternalId.get(internalPlayerId);
        if (cached != null) return Optional.of(cached);

        if (mongo != null) {
            try {
                Document doc = mongo.findById(internalPlayerId, Document.class, PLAYERS_COL);
                if (doc != null) {
                    PlayerRef ref = new PlayerRef(
                            doc.getString("_id"),
                            doc.getString("operatorId"),
                            doc.getString("externalId"),
                            doc.getString("displayName")
                    );
                    playersByInternalId.put(ref.playerId(), ref);
                    internalIdByExternalKey.put(ref.operatorId() + "::" + ref.externalId(), ref.playerId());
                    return Optional.of(ref);
                }
            } catch (Exception e) {
                log.warn("[OperatorRegistry] Mongo player find failed: {}", e.getMessage());
            }
        }
        return Optional.empty();
    }

    private void saveOperator(OperatorRecord record) {
        operators.put(record.getId(), record);
        if (mongo != null) {
            Document doc = new Document("_id", record.getId())
                    .append("name", record.getName())
                    .append("secret", record.getSecret())
                    .append("walletUrl", record.getWalletUrl())
                    .append("cashierUrl", record.getCashierUrl())
                    .append("enabled", record.isEnabled())
                    .append("createdAt", Date.from(record.getCreatedAt()))
                    .append("updatedAt", Date.from(record.getUpdatedAt()));
            mongo.save(doc, OPERATORS_COL);
        }
    }

    private void savePlayer(PlayerRef ref, String extKey) {
        if (mongo != null) {
            Document doc = new Document("_id", ref.playerId())
                    .append("extKey", extKey)
                    .append("operatorId", ref.operatorId())
                    .append("externalId", ref.externalId())
                    .append("displayName", ref.displayName())
                    .append("updatedAt", new Date());
            mongo.save(doc, PLAYERS_COL);
        }
    }

    private static OperatorRecord fromOperatorDoc(Document d) {
        Date created = d.getDate("createdAt");
        Date updated = d.getDate("updatedAt");
        return new OperatorRecord(
                d.getString("_id"),
                d.getString("name"),
                d.getString("secret"),
                d.getString("walletUrl"),
                d.getString("cashierUrl"),
                Boolean.TRUE.equals(d.getBoolean("enabled")),
                created != null ? created.toInstant() : Instant.now(),
                updated != null ? updated.toInstant() : Instant.now()
        );
    }

    public static boolean isOperatorPlayer(String playerId) {
        return playerId != null && playerId.startsWith("P_");
    }

    public static String generateSecret() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return HEX.formatHex(bytes);
    }

    private static String normalizeId(String id) {
        String clean = normalizeIdOrNull(id);
        if (clean == null || !OPERATOR_ID.matcher(clean).matches()) {
            throw new IllegalArgumentException("Invalid operator id (2-32 chars: a-z 0-9 _ -)");
        }
        return clean;
    }

    private static String normalizeIdOrNull(String id) {
        return id == null ? null : id.trim().toLowerCase(Locale.ROOT);
    }

    private static String requireName(String name) {
        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException("Operator name is required");
        }
        String clean = name.trim();
        return clean.length() > 80 ? clean.substring(0, 80) : clean;
    }

    private static String requireUrl(String url, String field) {
        String clean = optionalUrl(url, field);
        if (clean == null) throw new IllegalArgumentException(field + " is required");
        return clean;
    }

    private static String optionalUrl(String url, String field) {
        if (url == null || url.isBlank()) return null;
        String clean = stripTrailingSlash(url.trim());
        URI uri = URI.create(clean);
        if (uri.getScheme() == null || (!uri.getScheme().equalsIgnoreCase("http") && !uri.getScheme().equalsIgnoreCase("https"))) {
            throw new IllegalArgumentException(field + " must start with http:// or https://");
        }
        return clean;
    }

    private static String stripTrailingSlash(String url) {
        if (url == null) return null;
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    private static String sanitizeDisplayName(String displayName, String fallback) {
        String raw = (displayName == null || displayName.isBlank()) ? fallback : displayName;
        String cleaned = raw.replaceAll("[\\r\\n\\t<>\"']", "").trim();
        if (cleaned.isEmpty()) cleaned = "Player";
        return cleaned.length() > 24 ? cleaned.substring(0, 24) : cleaned;
    }
}
