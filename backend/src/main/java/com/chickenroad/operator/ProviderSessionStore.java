package com.chickenroad.operator;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Persists Operations 2051/2052 launch sessions in MongoDB collection "provider_sessions"
 * (retained 30 days beyond session TTL so late wins / refunds and outbox retries always succeed).
 */
@Service
public class ProviderSessionStore {

    private static final Logger log = LoggerFactory.getLogger(ProviderSessionStore.class);
    private static final String COLLECTION = "provider_sessions";

    public record ProviderSession(
            String playerId,
            String partnerCode,
            String gid,
            String gameCode,
            String sessionToken,
            String username,
            String userId,
            String currency,
            String lang,
            String extsess,
            String closeUrl,
            Instant updatedAt,
            Instant expireAt
    ) {}

    private final Map<String, ProviderSession> cache = new ConcurrentHashMap<>();
    private MongoTemplate mongo;

    @Autowired(required = false)
    public void setMongoTemplate(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public void save(ProviderSession session) {
        cache.put(session.playerId(), session);
        if (mongo != null) {
            try {
                Document doc = new Document("_id", session.playerId())
                        .append("partnerCode", session.partnerCode())
                        .append("gid", session.gid())
                        .append("gameCode", session.gameCode())
                        .append("sessionToken", session.sessionToken())
                        .append("username", session.username())
                        .append("userId", session.userId())
                        .append("currency", session.currency())
                        .append("lang", session.lang())
                        .append("extsess", session.extsess())
                        .append("closeUrl", session.closeUrl())
                        .append("updatedAt", Date.from(session.updatedAt()))
                        .append("expireAt", Date.from(session.expireAt()));
                mongo.save(doc, COLLECTION);
            } catch (Exception e) {
                log.warn("[ProviderSessionStore] Failed to persist session for {}: {}", session.playerId(), e.getMessage());
            }
        }
    }

    public Optional<ProviderSession> find(String playerId) {
        if (playerId == null || playerId.isBlank()) return Optional.empty();
        ProviderSession cached = cache.get(playerId);
        if (cached != null) return Optional.of(cached);

        if (mongo != null) {
            try {
                Document d = mongo.findById(playerId, Document.class, COLLECTION);
                if (d != null && d.getString("sessionToken") != null) {
                    Date updated = d.getDate("updatedAt");
                    Date expire = d.getDate("expireAt");
                    ProviderSession s = new ProviderSession(
                            d.getString("_id"),
                            d.getString("partnerCode"),
                            d.getString("gid"),
                            d.getString("gameCode"),
                            d.getString("sessionToken"),
                            d.getString("username"),
                            d.getString("userId"),
                            d.getString("currency"),
                            d.getString("lang"),
                            d.getString("extsess"),
                            d.getString("closeUrl"),
                            updated != null ? updated.toInstant() : Instant.now(),
                            expire != null ? expire.toInstant() : Instant.now().plus(Duration.ofDays(30))
                    );
                    cache.put(playerId, s);
                    return Optional.of(s);
                }
            } catch (Exception e) {
                log.warn("[ProviderSessionStore] Failed to load session for {}: {}", playerId, e.getMessage());
            }
        }
        return Optional.empty();
    }
}
