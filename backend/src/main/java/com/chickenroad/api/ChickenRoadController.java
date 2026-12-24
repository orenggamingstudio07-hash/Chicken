package com.chickenroad.api;

import com.chickenroad.api.ApiModels.*;
import com.chickenroad.operator.SessionTokenService;
import com.chickenroad.service.ChickenRoadService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ChickenRoadController {

    private static final String DEFAULT_PLAYER_ID = "demo-player";
    private final ChickenRoadService service;
    private SessionTokenService sessionTokens;
    private boolean allowDemoMode = true;

    public ChickenRoadController(ChickenRoadService service) {
        this.service = service;
    }

    @Autowired(required = false)
    public void setSessionTokens(SessionTokenService sessionTokens) {
        this.sessionTokens = sessionTokens;
    }

    @Value("${chicken-road.allow-demo-mode:true}")
    public void setAllowDemoMode(boolean allowDemoMode) {
        this.allowDemoMode = allowDemoMode;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "UP",
                "service", "chicken-road-backend",
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/config")
    public ConfigResponse config() {
        return service.getConfig();
    }

    @GetMapping("/state")
    public StateResponse state(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId
    ) {
        return service.getState(resolvePlayerId(authHeader, playerId));
    }

    @PostMapping("/round/start")
    public RoundActionResponse startRound(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId,
            @RequestBody StartRoundRequest request
    ) {
        return service.startRound(resolvePlayerId(authHeader, playerId), request);
    }

    @PostMapping("/round/step")
    public RoundActionResponse step(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId,
            @RequestBody(required = false) RoundIdRequest request
    ) {
        return service.step(resolvePlayerId(authHeader, playerId), request);
    }

    @PostMapping("/round/cashout")
    public RoundActionResponse cashOut(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId,
            @RequestBody(required = false) RoundIdRequest request
    ) {
        return service.cashOut(resolvePlayerId(authHeader, playerId), request);
    }

    @PostMapping("/fairness/client-seed")
    public FairnessView updateClientSeed(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId,
            @RequestBody ClientSeedRequest request
    ) {
        return service.updateClientSeed(resolvePlayerId(authHeader, playerId), request);
    }

    @PostMapping("/fairness/rotate")
    public StateResponse rotateServerSeed(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId
    ) {
        return service.rotateServerSeed(resolvePlayerId(authHeader, playerId));
    }

    @PostMapping("/fairness/verify")
    public VerifyResponse verify(@RequestBody VerifyRequest request) {
        return service.verifyRound(request);
    }

    @PostMapping("/wallet/reset-demo")
    public StateResponse resetDemo(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Player-Id", required = false) String playerId
    ) {
        return service.resetDemoBalance(resolvePlayerId(authHeader, playerId));
    }

    private String resolvePlayerId(String authHeader, String fallbackHeader) {
        // 1. Authenticated B2B operator session (Authorization: Bearer <token>)
        if (authHeader != null && authHeader.regionMatches(true, 0, "Bearer ", 0, 7)) {
            String token = authHeader.substring(7).trim();
            if (sessionTokens != null) {
                return sessionTokens.verify(token)
                        .map(SessionTokenService.SessionClaims::playerId)
                        .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,
                                "Session expired or invalid. Please relaunch from your operator account."));
            }
        }
        // 2. Demo fallback (disable via chicken-road.allow-demo-mode=false in production)
        if (!allowDemoMode) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Valid operator session required");
        }
        if (fallbackHeader == null || fallbackHeader.isBlank()) {
            return DEFAULT_PLAYER_ID;
        }
        String clean = fallbackHeader.trim();
        return clean.length() > 64 ? clean.substring(0, 64) : clean;
    }
}
