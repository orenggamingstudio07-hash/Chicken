package com.chickenroad.operator;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Operator launch & session exchange endpoints (supports BOTH Rummy protocols):
 *  - POST /api/operator/launch  (Direct B2B HMAC-SHA256 signed server-to-server launch)
 *  - POST /api/operator/session (Operations 2051 ?token=&partner_code=&gid=... OR Direct ?launch=<code>)
 */
@RestController
@RequestMapping("/api/operator")
public class OperatorController {

    private static final Logger log = LoggerFactory.getLogger(OperatorController.class);
    private static final int MAX_BODY_BYTES = 4096;

    private final OperatorRegistry registry;
    private final OperatorLaunchService launches;
    private final ObjectMapper objectMapper;

    public OperatorController(OperatorRegistry registry, OperatorLaunchService launches, ObjectMapper objectMapper) {
        this.registry = registry;
        this.launches = launches;
        this.objectMapper = objectMapper;
    }

    @PostMapping("/launch")
    public ResponseEntity<Map<String, Object>> launch(
            HttpServletRequest request,
            @RequestBody(required = false) byte[] rawBody
    ) {
        if (rawBody == null || rawBody.length == 0 || rawBody.length > MAX_BODY_BYTES) {
            return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "JSON body required");
        }
        String body = new String(rawBody, StandardCharsets.UTF_8);
        String operatorId = request.getHeader(RequestSignature.OPERATOR_HEADER);
        Optional<OperatorRecord> op = registry.findEnabled(operatorId);

        if (op.isEmpty() || !RequestSignature.verify(
                op.get().getSecret(),
                request.getHeader(RequestSignature.TIMESTAMP_HEADER),
                body,
                request.getHeader(RequestSignature.SIGNATURE_HEADER),
                Instant.now()
        )) {
            log.warn("[Operator] Rejected launch request (operator={})", operatorId);
            return error(HttpStatus.UNAUTHORIZED, "BAD_SIGNATURE", "Unknown operator or invalid signature");
        }

        String playerId;
        String displayName;
        try {
            JsonNode json = objectMapper.readTree(body);
            playerId = json.path("playerId").asText(null);
            displayName = json.path("displayName").asText(null);
        } catch (Exception e) {
            return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Body must be valid JSON");
        }

        try {
            OperatorLaunchService.LaunchResult result = launches.launch(op.get().getId(), playerId, displayName);
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("launchUrl", result.launchUrl());
            out.put("expiresInSeconds", result.expiresInSeconds());
            return ResponseEntity.ok(out);
        } catch (IllegalArgumentException e) {
            return error(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", e.getMessage());
        }
    }

    @PostMapping("/session")
    public ResponseEntity<Map<String, Object>> session(@RequestBody(required = false) Map<String, Object> body) {
        if (body == null || body.isEmpty()) {
            return error(HttpStatus.UNAUTHORIZED, "INVALID_LAUNCH",
                    "This game link has expired or was already used. Please launch again from your account.");
        }

        String token = str(body, "token");
        String partnerCode = str(body, "partner_code", "partnerCode");

        // 1. Operations 2051/2052 boot (?token=...&partner_code=...&gid=...)
        if (token != null || partnerCode != null) {
            OperatorLaunchService.OperationsRedeemResult res = launches.redeemOperations(
                    new OperatorLaunchService.OperationsLaunchRequest(
                            token,
                            partnerCode,
                            str(body, "gid"),
                            str(body, "game_code", "gameCode"),
                            str(body, "username"),
                            str(body, "user_id", "userId"),
                            str(body, "currency"),
                            str(body, "lang"),
                            str(body, "extsess"),
                            str(body, "close_url", "closeUrl")
                    )
            );
            if (!res.ok()) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("success", false);
                err.put("error", res.error());
                if (res.errorCode() != null) err.put("errorCode", res.errorCode());
                err.put("message", res.message());
                if (res.closeUrl() != null) err.put("closeUrl", res.closeUrl());
                HttpStatus status = "OPERATIONS_UNAVAILABLE".equals(res.error())
                        || "OPERATIONS_NOT_CONFIGURED".equals(res.error())
                        ? HttpStatus.SERVICE_UNAVAILABLE
                        : HttpStatus.UNAUTHORIZED;
                return ResponseEntity.status(status).body(err);
            }
            return ResponseEntity.ok(sessionPayload(res.session()));
        }

        // 2. Direct B2B / Mock Operator single-use ?launch=<code>
        String code = str(body, "code");
        return launches.redeem(code)
                .<ResponseEntity<Map<String, Object>>>map(s -> ResponseEntity.ok(sessionPayload(s)))
                .orElseGet(() -> error(HttpStatus.UNAUTHORIZED, "INVALID_LAUNCH",
                        "This game link has expired or was already used. Please launch again from your account."));
    }

    private static Map<String, Object> sessionPayload(OperatorLaunchService.SessionResult s) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("token", s.token());
        out.put("tokenType", "Bearer");
        out.put("playerId", s.playerId());
        out.put("displayName", s.displayName());
        out.put("operatorId", s.operatorId());
        out.put("expiresInSeconds", s.expiresInSeconds());
        if (s.balance() != null) out.put("balance", s.balance());
        out.put("currency", s.currency() != null ? s.currency() : "INR");
        if (s.cashierUrl() != null) out.put("cashierUrl", s.cashierUrl());
        if (s.partnerCode() != null) out.put("partnerCode", s.partnerCode());
        if (s.gid() != null) out.put("gid", s.gid());
        if (s.gameCode() != null) out.put("gameCode", s.gameCode());
        if (s.lang() != null) out.put("lang", s.lang());
        if (s.closeUrl() != null) out.put("closeUrl", s.closeUrl());
        return out;
    }

    private static String str(Map<String, Object> body, String... keys) {
        for (String key : keys) {
            Object val = body.get(key);
            if (val != null) {
                String s = String.valueOf(val).trim();
                if (!s.isEmpty() && !"null".equalsIgnoreCase(s)) return s;
            }
        }
        return null;
    }

    private static ResponseEntity<Map<String, Object>> error(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(Map.of("success", false, "error", code, "message", message));
    }
}
