package com.chickenroad.operator;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Operator management API (exact Rummy contract). Protected by header {@code X-Admin-Key}.
 * Secret is returned ONLY on create and rotate-secret; never in list/update.
 */
@RestController
@RequestMapping("/api/admin/operators")
public class OperatorAdminController {

    private final OperatorRegistry registry;
    private final String adminKey;

    public OperatorAdminController(
            OperatorRegistry registry,
            @Value("${chicken-road.admin-key:dev-admin-key}") String adminKey
    ) {
        this.registry = registry;
        this.adminKey = adminKey == null ? "" : adminKey.trim();
    }

    @GetMapping
    public ResponseEntity<?> list(@RequestHeader(value = "X-Admin-Key", required = false) String key) {
        if (!authorized(key)) return unauthorized();
        List<Map<String, Object>> result = registry.list().stream().map(r -> view(r, false)).toList();
        return ResponseEntity.ok(result);
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestBody Map<String, String> body
    ) {
        if (!authorized(key)) return unauthorized();
        try {
            OperatorRecord rec = registry.create(
                    body.get("id"), body.get("name"), body.get("walletUrl"), body.get("cashierUrl")
            );
            return ResponseEntity.status(HttpStatus.CREATED).body(view(rec, true));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}")
    public ResponseEntity<Map<String, Object>> update(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) {
        if (!authorized(key)) return unauthorized();
        try {
            Object enabled = body.get("enabled");
            return registry.update(id, asString(body.get("name")), asString(body.get("walletUrl")),
                            asString(body.get("cashierUrl")), enabled instanceof Boolean b ? b : null)
                    .map(rec -> ResponseEntity.ok(view(rec, false)))
                    .orElseGet(() -> ResponseEntity.notFound().build());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PostMapping("/{id}/rotate-secret")
    public ResponseEntity<Map<String, Object>> rotateSecret(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @PathVariable String id
    ) {
        if (!authorized(key)) return unauthorized();
        return registry.rotateSecret(id)
                .map(rec -> ResponseEntity.ok(view(rec, true)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    private boolean authorized(String provided) {
        if (adminKey.isEmpty() || provided == null || provided.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                adminKey.getBytes(StandardCharsets.UTF_8),
                provided.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    private static ResponseEntity<Map<String, Object>> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("success", false, "error", "UNAUTHORIZED", "message", "Invalid or missing X-Admin-Key"));
    }

    private static String asString(Object value) {
        return value instanceof String s ? s : null;
    }

    private static Map<String, Object> view(OperatorRecord rec, boolean includeSecret) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", rec.getId());
        map.put("name", rec.getName());
        map.put("walletUrl", rec.getWalletUrl());
        map.put("cashierUrl", rec.getCashierUrl());
        map.put("enabled", rec.isEnabled());
        map.put("createdAt", rec.getCreatedAt());
        map.put("updatedAt", rec.getUpdatedAt());
        if (includeSecret) {
            map.put("secret", rec.getSecret());
        }
        return map;
    }
}
