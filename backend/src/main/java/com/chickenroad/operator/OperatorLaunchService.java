package com.chickenroad.operator;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Handles both launch modes (exact Rummy compatibility):
 *  1. Direct B2B / Mock Operator (?launch=<code>) -> single-use code exchange
 *  2. Operations 2051/2052 (?token=...&partner_code=...&gid=...) -> validates token via 2051 balance API
 */
@Service
public class OperatorLaunchService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

    public record LaunchResult(String launchUrl, String playerId, long expiresInSeconds) {}

    public record SessionResult(
            String token,
            String playerId,
            String displayName,
            String operatorId,
            long expiresInSeconds,
            BigDecimal balance,
            String currency,
            String cashierUrl,
            String partnerCode,
            String gid,
            String gameCode,
            String lang,
            String closeUrl
    ) {}

    public record OperationsLaunchRequest(
            String token,
            String partnerCode,
            String gid,
            String gameCode,
            String username,
            String userId,
            String currency,
            String lang,
            String extsess,
            String closeUrl
    ) {}

    public record OperationsRedeemResult(
            boolean ok,
            SessionResult session,
            String error,
            String errorCode,
            String message,
            String closeUrl
    ) {
        static OperationsRedeemResult success(SessionResult s) {
            return new OperationsRedeemResult(true, s, null, null, null, s.closeUrl());
        }

        static OperationsRedeemResult failure(String error, String errorCode, String message, String closeUrl) {
            return new OperationsRedeemResult(false, null, error, errorCode, message, closeUrl);
        }
    }

    private record PendingLaunch(String code, OperatorRegistry.PlayerRef player, Instant expiresAt) {}

    private final OperatorRegistry registry;
    private final SessionTokenService tokenService;
    private final OperatorWalletClient walletClient;
    private final String gameUrl;
    private final Duration codeTtl;
    private final Duration sessionTtl;
    private final Map<String, PendingLaunch> codes = new ConcurrentHashMap<>();

    private OperationsWalletClient operationsClient;
    private ProviderSessionStore sessionStore;

    public OperatorLaunchService(
            OperatorRegistry registry,
            SessionTokenService tokenService,
            OperatorWalletClient walletClient,
            @Value("${chicken-road.game-url:http://localhost:5174}") String gameUrl,
            @Value("${chicken-road.operator.launch-code-ttl-seconds:120}") long codeTtlSeconds,
            @Value("${chicken-road.operator.session-ttl-hours:12}") long sessionTtlHours
    ) {
        this.registry = registry;
        this.tokenService = tokenService;
        this.walletClient = walletClient;
        this.gameUrl = gameUrl.endsWith("/") ? gameUrl.substring(0, gameUrl.length() - 1) : gameUrl;
        this.codeTtl = Duration.ofSeconds(codeTtlSeconds);
        this.sessionTtl = Duration.ofHours(sessionTtlHours);
    }

    @Autowired(required = false)
    public void setOperationsClient(OperationsWalletClient operationsClient) {
        this.operationsClient = operationsClient;
    }

    @Autowired(required = false)
    public void setSessionStore(ProviderSessionStore sessionStore) {
        this.sessionStore = sessionStore;
    }

    public LaunchResult launch(String operatorId, String externalPlayerId, String displayName) {
        OperatorRegistry.PlayerRef player = registry.resolveOrCreatePlayer(operatorId, externalPlayerId, displayName);
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        String code = B64.encodeToString(bytes);
        codes.put(code, new PendingLaunch(code, player, Instant.now().plus(codeTtl)));

        String launchUrl = gameUrl + "/?launch=" + URLEncoder.encode(code, StandardCharsets.UTF_8);
        return new LaunchResult(launchUrl, player.playerId(), codeTtl.toSeconds());
    }

    public Optional<SessionResult> redeem(String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        PendingLaunch pending = codes.remove(code.trim());
        if (pending == null || pending.expiresAt().isBefore(Instant.now())) return Optional.empty();

        Optional<OperatorRecord> opOpt = registry.findEnabled(pending.player().operatorId());
        if (opOpt.isEmpty()) return Optional.empty();
        OperatorRecord op = opOpt.get();

        BigDecimal balance;
        try {
            OperatorWalletClient.Reply reply = walletClient.balance(pending.player());
            if (!reply.ok()) return Optional.empty();
            balance = reply.balance();
        } catch (OperatorWalletException e) {
            return Optional.empty();
        }

        long expEpoch = Instant.now().plus(sessionTtl).getEpochSecond();
        String token = tokenService.issue(new SessionTokenService.SessionClaims(
                pending.player().playerId(), pending.player().operatorId(), pending.player().displayName(), expEpoch
        ));

        return Optional.of(new SessionResult(
                token, pending.player().playerId(), pending.player().displayName(), pending.player().operatorId(),
                sessionTtl.toSeconds(), balance, OperatorWalletClient.CURRENCY,
                buildCashierUrl(op.getCashierUrl(), pending.player().externalId()),
                pending.player().operatorId(), null, "CHICKEN_ROAD", "en", null
        ));
    }

    /** Validates Operations launch via 2051 POST /api/v1/wallet/balance and persists provider session. */
    public OperationsRedeemResult redeemOperations(OperationsLaunchRequest req) {
        String closeUrl = sanitizeCloseUrl(req != null ? req.closeUrl() : null);
        if (req == null || isBlank(req.token())) {
            return OperationsRedeemResult.failure("INVALID_LAUNCH", null, "Missing session token from launch URL.", closeUrl);
        }
        if (isBlank(req.partnerCode())) {
            return OperationsRedeemResult.failure("INVALID_LAUNCH", null, "Missing partner_code from launch URL.", closeUrl);
        }
        String rawToken = req.token().trim();
        String partnerCode = req.partnerCode().trim().toUpperCase(Locale.ROOT);
        if (rawToken.length() > 512 || !partnerCode.matches("^[A-Z0-9_-]{1,64}$")) {
            return OperationsRedeemResult.failure("INVALID_LAUNCH", null, "Invalid launch parameters.", closeUrl);
        }
        if (operationsClient == null || !operationsClient.isConfigured()) {
            return OperationsRedeemResult.failure("OPERATIONS_NOT_CONFIGURED", null,
                    "Operations service is not configured on this server.", closeUrl);
        }

        OperationsWalletClient.Reply balReply;
        try {
            balReply = operationsClient.getBalance(rawToken, partnerCode);
        } catch (OperatorWalletException e) {
            return OperationsRedeemResult.failure(
                    e.isSessionInvalid() ? "SESSION_INVALID" : "OPERATIONS_UNAVAILABLE",
                    e.getErrorCode(), e.getMessage(), closeUrl);
        }
        if (!balReply.ok()) {
            return OperationsRedeemResult.failure(
                    balReply.sessionInvalid() ? "SESSION_INVALID" : "INVALID_LAUNCH",
                    balReply.errorCode(),
                    balReply.sessionInvalid()
                            ? "Your game session has expired. Please relaunch from your lobby."
                            : (balReply.rawMessage() != null ? balReply.rawMessage() : "Unable to verify session."),
                    closeUrl);
        }

        String userId = !isBlank(req.userId()) ? req.userId().trim() : null;
        String username = !isBlank(req.username()) ? req.username().trim() : null;
        String gid = !isBlank(req.gid()) ? req.gid().trim() : null;
        String gameCode = !isBlank(req.gameCode()) ? req.gameCode().trim().toUpperCase(Locale.ROOT) : "CHICKEN_ROAD";
        String currency = !isBlank(req.currency()) ? req.currency().trim().toUpperCase(Locale.ROOT) : "INR";
        String lang = !isBlank(req.lang()) ? req.lang().trim().toLowerCase(Locale.ROOT) : "en";
        String extsess = !isBlank(req.extsess()) ? req.extsess().trim() : null;

        String externalId = resolveSafeExternalId(userId, username, rawToken);
        String displayName = username != null ? username : (userId != null ? userId : "Player");
        OperatorRegistry.PlayerRef player = registry.resolveOrCreatePlayer(partnerCode, externalId, displayName);

        if (sessionStore != null) {
            Instant now = Instant.now();
            sessionStore.save(new ProviderSessionStore.ProviderSession(
                    player.playerId(), partnerCode, gid, gameCode, rawToken, username, userId,
                    currency, lang, extsess, closeUrl, now, now.plus(sessionTtl).plus(Duration.ofDays(30))
            ));
        }

        long expEpoch = Instant.now().plus(sessionTtl).getEpochSecond();
        String jwt = tokenService.issue(new SessionTokenService.SessionClaims(
                player.playerId(), partnerCode, player.displayName(), expEpoch
        ));

        return OperationsRedeemResult.success(new SessionResult(
                jwt, player.playerId(), player.displayName(), partnerCode, sessionTtl.toSeconds(),
                balReply.balance(), currency, null, partnerCode, gid, gameCode, lang, closeUrl
        ));
    }

    private static String resolveSafeExternalId(String userId, String username, String token) {
        String candidate = userId != null ? userId : username;
        if (candidate != null && candidate.matches("[A-Za-z0-9_.@:-]{1,64}")) {
            return candidate;
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest((candidate != null ? candidate : token).getBytes(StandardCharsets.UTF_8));
            return "op_" + HexFormat.of().formatHex(hash).substring(0, 16);
        } catch (Exception e) {
            return "op_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        }
    }

    private static String sanitizeCloseUrl(String raw) {
        if (isBlank(raw) || raw.length() > 1024) return null;
        try {
            URI uri = URI.create(raw.trim());
            if (uri.getScheme() != null && (uri.getScheme().equalsIgnoreCase("http") || uri.getScheme().equalsIgnoreCase("https"))) {
                return uri.toString();
            }
        } catch (Exception ignored) {
            return null;
        }
        return null;
    }

    private static String buildCashierUrl(String baseCashierUrl, String externalPlayerId) {
        if (isBlank(baseCashierUrl)) return null;
        String sep = baseCashierUrl.contains("?") ? "&" : "?";
        return baseCashierUrl + sep + "playerId=" + URLEncoder.encode(externalPlayerId, StandardCharsets.UTF_8);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
