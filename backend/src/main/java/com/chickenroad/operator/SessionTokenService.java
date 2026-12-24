package com.chickenroad.operator;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;

/**
 * Pure Java HMAC-SHA256 signed session token (zero external JWT dependencies).
 * Format: {@code base64url(jsonPayload).base64url(hmacSha256)}.
 */
@Service
public class SessionTokenService {

    public record SessionClaims(
            String playerId,
            String operatorId,
            String displayName,
            long expEpochSeconds
    ) {}

    private static final Base64.Encoder B64_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder B64_DEC = Base64.getUrlDecoder();

    private final byte[] signingKey;
    private final ObjectMapper objectMapper;

    public SessionTokenService(
            ObjectMapper objectMapper,
            @Value("${chicken-road.session-secret:}") String configuredSecret
    ) {
        this.objectMapper = objectMapper;
        if (configuredSecret != null && configuredSecret.trim().length() >= 16) {
            this.signingKey = configuredSecret.trim().getBytes(StandardCharsets.UTF_8);
        } else {
            byte[] random = new byte[32];
            new SecureRandom().nextBytes(random);
            this.signingKey = HexFormat.of().formatHex(random).getBytes(StandardCharsets.UTF_8);
        }
    }

    public String issue(SessionClaims claims) {
        try {
            byte[] payload = objectMapper.writeValueAsBytes(claims);
            String payloadB64 = B64_ENC.encodeToString(payload);
            String sigB64 = B64_ENC.encodeToString(hmac(payloadB64));
            return payloadB64 + "." + sigB64;
        } catch (Exception e) {
            throw new IllegalStateException("Could not issue session token", e);
        }
    }

    public Optional<SessionClaims> verify(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        String[] parts = token.trim().split("\\.");
        if (parts.length != 2) return Optional.empty();
        try {
            byte[] expected = hmac(parts[0]);
            byte[] actual = B64_DEC.decode(parts[1]);
            if (!MessageDigest.isEqual(expected, actual)) {
                return Optional.empty();
            }
            SessionClaims claims = objectMapper.readValue(B64_DEC.decode(parts[0]), SessionClaims.class);
            if (claims == null || claims.playerId() == null || claims.expEpochSeconds() <= Instant.now().getEpochSecond()) {
                return Optional.empty();
            }
            return Optional.of(claims);
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    private byte[] hmac(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingKey, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", e);
        }
    }
}
