package com.chickenroad.admin;

import com.chickenroad.config.ChickenRoadProperties;
import com.chickenroad.engine.Difficulty;
import com.chickenroad.operator.OperatorWalletOutbox;
import com.chickenroad.service.ChickenRoadService;
import com.chickenroad.service.ChickenRoadService.AdminActiveRound;
import com.chickenroad.service.ChickenRoadService.AdminRoundRecord;
import com.chickenroad.wallet.InMemoryWalletAdapter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

/**
 * Full Admin Panel API for Profit & Loss (GGR), rounds, players, live active games,
 * wallet outbox retry queue, demo ledger, and live risk/limit settings.
 * Protected by constant-time {@code X-Admin-Key} verification.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminDashboardController {

    private final ChickenRoadService gameService;
    private final ChickenRoadProperties properties;
    private final String adminKey;
    private InMemoryWalletAdapter demoWallet;
    private OperatorWalletOutbox outbox;

    public AdminDashboardController(
            ChickenRoadService gameService,
            ChickenRoadProperties properties,
            @Value("${chicken-road.admin-key:dev-admin-key}") String adminKey
    ) {
        this.gameService = gameService;
        this.properties = properties;
        this.adminKey = adminKey == null ? "" : adminKey.trim();
    }

    @Autowired(required = false)
    public void setDemoWallet(InMemoryWalletAdapter demoWallet) {
        this.demoWallet = demoWallet;
    }

    @Autowired(required = false)
    public void setOutbox(OperatorWalletOutbox outbox) {
        this.outbox = outbox;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health(
            @RequestHeader(value = "X-Admin-Key", required = false) String key
    ) {
        if (!authorized(key)) return unauthorized();
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "mongoConnected", gameService.isMongoConnected(),
                "currency", properties.getCurrency(),
                "activeSessions", gameService.getSessionCount(),
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/overview")
    public ResponseEntity<?> overview(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String difficulty
    ) {
        if (!authorized(key)) return unauthorized();

        Instant fromInstant = parseInstant(from);
        Instant toInstant = parseInstant(to);
        List<AdminRoundRecord> rounds = gameService.getAllRoundsForAdmin(fromInstant, toInstant, difficulty, null, null);
        List<AdminActiveRound> activeRounds = gameService.getActiveRoundsForAdmin();

        BigDecimal totalBets = BigDecimal.ZERO;
        BigDecimal totalPayouts = BigDecimal.ZERO;
        BigDecimal biggestPlayerWin = BigDecimal.ZERO;
        BigDecimal biggestHouseWin = BigDecimal.ZERO;
        BigDecimal sumWinMult = BigDecimal.ZERO;

        int bustedCount = 0;
        int cashedOutCount = 0;
        int wonEggCount = 0;
        Set<String> uniquePlayers = new HashSet<>();

        Map<LocalDate, BucketAcc> dailyMap = new TreeMap<>();
        Map<String, BucketAcc> diffMap = new LinkedHashMap<>();
        for (Difficulty d : Difficulty.values()) {
            diffMap.put(d.name(), new BucketAcc(d.name()));
        }
        Map<String, BucketAcc> operatorMap = new LinkedHashMap<>();

        for (AdminRoundRecord r : rounds) {
            totalBets = totalBets.add(r.betAmount());
            totalPayouts = totalPayouts.add(r.payout());
            if (r.playerId() != null) uniquePlayers.add(r.playerId());

            if ("BUSTED".equalsIgnoreCase(r.status())) {
                bustedCount++;
                if (r.betAmount().compareTo(biggestHouseWin) > 0) {
                    biggestHouseWin = r.betAmount();
                }
            } else if ("WON_EGG".equalsIgnoreCase(r.status())) {
                wonEggCount++;
                sumWinMult = sumWinMult.add(r.multiplier());
                if (r.payout().compareTo(biggestPlayerWin) > 0) {
                    biggestPlayerWin = r.payout();
                }
            } else if ("CASHED_OUT".equalsIgnoreCase(r.status())) {
                cashedOutCount++;
                sumWinMult = sumWinMult.add(r.multiplier());
                if (r.payout().compareTo(biggestPlayerWin) > 0) {
                    biggestPlayerWin = r.payout();
                }
            }

            if (r.finishedAt() != null) {
                LocalDate day = r.finishedAt().atZone(ZoneOffset.UTC).toLocalDate();
                dailyMap.computeIfAbsent(day, d -> new BucketAcc(d.toString())).add(r);
            }
            diffMap.computeIfAbsent(r.difficulty(), BucketAcc::new).add(r);
            String op = r.operatorId() != null ? r.operatorId() : "DEMO";
            operatorMap.computeIfAbsent(op, BucketAcc::new).add(r);
        }

        BigDecimal houseProfit = totalBets.subtract(totalPayouts).setScale(2, RoundingMode.HALF_UP);
        BigDecimal actualRtpPct = percent(totalPayouts, totalBets);
        BigDecimal houseEdgePct = totalBets.compareTo(BigDecimal.ZERO) > 0
                ? percent(houseProfit, totalBets)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal targetRtpPct = properties.getRtp().multiply(BigDecimal.valueOf(100)).setScale(2, RoundingMode.HALF_UP);
        int totalWins = cashedOutCount + wonEggCount;
        BigDecimal avgBet = rounds.isEmpty()
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : totalBets.divide(BigDecimal.valueOf(rounds.size()), 2, RoundingMode.HALF_UP);
        BigDecimal avgWinMult = totalWins == 0
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : sumWinMult.divide(BigDecimal.valueOf(totalWins), 2, RoundingMode.HALF_UP);

        BigDecimal liveExposure = activeRounds.stream()
                .map(AdminActiveRound::potentialPayout)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal liveAtRisk = activeRounds.stream()
                .map(AdminActiveRound::betAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        List<Map<String, Object>> dailySeries = dailyMap.values().stream()
                .map(BucketAcc::toMap)
                .toList();
        Map<Difficulty, BigDecimal> diffTargetRtps = gameService.getDifficultyRtps();
        List<Map<String, Object>> difficultyBreakdown = diffMap.values().stream()
                .map(acc -> {
                    Map<String, Object> m = acc.toMap();
                    try {
                        Difficulty d = Difficulty.fromString(acc.key);
                        BigDecimal tPct = diffTargetRtps.get(d).multiply(BigDecimal.valueOf(100)).setScale(2, RoundingMode.HALF_UP);
                        m.put("targetRtpPct", tPct);
                    } catch (IllegalArgumentException ignored) {
                        m.put("targetRtpPct", targetRtpPct);
                    }
                    return m;
                })
                .toList();
        List<Map<String, Object>> operatorBreakdown = operatorMap.values().stream()
                .map(BucketAcc::toMap)
                .sorted((a, b) -> ((BigDecimal) b.get("totalBets")).compareTo((BigDecimal) a.get("totalBets")))
                .toList();

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalRounds", rounds.size());
        kpis.put("activeRounds", activeRounds.size());
        kpis.put("uniquePlayers", uniquePlayers.size());
        kpis.put("totalBets", scale2(totalBets));
        kpis.put("totalPayouts", scale2(totalPayouts));
        kpis.put("houseProfit", houseProfit);
        kpis.put("actualRtpPct", actualRtpPct);
        kpis.put("targetRtpPct", targetRtpPct);
        kpis.put("houseEdgePct", houseEdgePct);
        kpis.put("bustedCount", bustedCount);
        kpis.put("cashedOutCount", cashedOutCount);
        kpis.put("wonEggCount", wonEggCount);
        kpis.put("biggestPlayerWin", scale2(biggestPlayerWin));
        kpis.put("biggestHouseWin", scale2(biggestHouseWin));
        kpis.put("avgBet", avgBet);
        kpis.put("avgWinMultiplier", avgWinMult);
        kpis.put("liveExposure", liveExposure);
        kpis.put("liveAtRisk", liveAtRisk);
        kpis.put("currency", properties.getCurrency());
        kpis.put("pendingOutbox", outbox != null ? outbox.getPending().size() : 0);
        kpis.put("mongoConnected", gameService.isMongoConnected());

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("kpis", kpis);
        response.put("dailySeries", dailySeries);
        response.put("difficultyBreakdown", difficultyBreakdown);
        response.put("operatorBreakdown", operatorBreakdown);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/rounds")
    public ResponseEntity<?> rounds(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size
    ) {
        if (!authorized(key)) return unauthorized();

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(200, size));
        List<AdminRoundRecord> all = gameService.getAllRoundsForAdmin(
                parseInstant(from), parseInstant(to), difficulty, status, search
        );
        int fromIdx = Math.min(safePage * safeSize, all.size());
        int toIdx = Math.min(fromIdx + safeSize, all.size());

        BigDecimal filteredBets = all.stream().map(AdminRoundRecord::betAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal filteredPayouts = all.stream().map(AdminRoundRecord::payout).reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("items", all.subList(fromIdx, toIdx));
        body.put("total", all.size());
        body.put("page", safePage);
        body.put("size", safeSize);
        body.put("totalPages", all.isEmpty() ? 1 : (int) Math.ceil((double) all.size() / safeSize));
        body.put("filteredBets", scale2(filteredBets));
        body.put("filteredPayouts", scale2(filteredPayouts));
        body.put("filteredHouseProfit", scale2(filteredBets.subtract(filteredPayouts)));
        return ResponseEntity.ok(body);
    }

    @GetMapping(value = "/rounds/export.csv", produces = "text/csv")
    public ResponseEntity<byte[]> exportCsv(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search
    ) {
        if (!authorized(key)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        List<AdminRoundRecord> all = gameService.getAllRoundsForAdmin(
                parseInstant(from), parseInstant(to), difficulty, status, search
        );
        StringBuilder sb = new StringBuilder();
        sb.append("roundId,finishedAt,playerId,operatorId,difficulty,status,stepsCleared,totalLanes,multiplier,betAmount,payout,houseProfit,playerProfit,nonce\n");
        for (AdminRoundRecord r : all) {
            sb.append(csv(r.roundId())).append(',')
                    .append(csv(r.finishedAt() != null ? r.finishedAt().toString() : "")).append(',')
                    .append(csv(r.playerId())).append(',')
                    .append(csv(r.operatorId())).append(',')
                    .append(csv(r.difficulty())).append(',')
                    .append(csv(r.status())).append(',')
                    .append(r.stepsCleared()).append(',')
                    .append(r.totalLanes()).append(',')
                    .append(r.multiplier()).append(',')
                    .append(r.betAmount()).append(',')
                    .append(r.payout()).append(',')
                    .append(r.houseProfit()).append(',')
                    .append(r.playerProfit()).append(',')
                    .append(r.nonce()).append('\n');
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"chicken-road-pnl.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/active-rounds")
    public ResponseEntity<?> activeRounds(@RequestHeader(value = "X-Admin-Key", required = false) String key) {
        if (!authorized(key)) return unauthorized();
        List<AdminActiveRound> active = gameService.getActiveRoundsForAdmin();
        BigDecimal totalAtRisk = active.stream().map(AdminActiveRound::betAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalExposure = active.stream().map(AdminActiveRound::potentialPayout).reduce(BigDecimal.ZERO, BigDecimal::add);
        return ResponseEntity.ok(Map.of(
                "items", active,
                "count", active.size(),
                "totalAtRisk", scale2(totalAtRisk),
                "totalExposure", scale2(totalExposure)
        ));
    }

    @GetMapping("/players")
    public ResponseEntity<?> players(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestParam(required = false) String search
    ) {
        if (!authorized(key)) return unauthorized();
        List<AdminRoundRecord> all = gameService.getAllRoundsForAdmin(null, null, null, null, search);

        Map<String, PlayerAcc> accMap = new LinkedHashMap<>();
        for (AdminRoundRecord r : all) {
            accMap.computeIfAbsent(r.playerId(), id -> new PlayerAcc(id, r.operatorId())).add(r);
        }
        // Include players with currently active rounds even if 0 completed rounds yet
        for (AdminActiveRound a : gameService.getActiveRoundsForAdmin()) {
            PlayerAcc p = accMap.computeIfAbsent(a.playerId(), id -> new PlayerAcc(id, a.operatorId()));
            p.hasActiveRound = true;
            if (p.lastActiveAt == null || (a.startedAt() != null && a.startedAt().isAfter(p.lastActiveAt))) {
                p.lastActiveAt = a.startedAt();
            }
        }

        List<Map<String, Object>> players = accMap.values().stream()
                .map(p -> p.toMap(gameService.getPlayerWalletBalanceIfDemo(p.playerId)))
                .sorted((a, b) -> ((BigDecimal) b.get("totalBets")).compareTo((BigDecimal) a.get("totalBets")))
                .toList();

        return ResponseEntity.ok(players);
    }

    @GetMapping("/outbox")
    public ResponseEntity<?> outboxList(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestParam(defaultValue = "100") int limit
    ) {
        if (!authorized(key)) return unauthorized();
        if (outbox == null) return ResponseEntity.ok(List.of());
        List<Map<String, Object>> items = outbox.listAll(Math.min(500, limit)).stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.id());
            m.put("kind", e.kind().name());
            m.put("operatorId", e.player() != null ? e.player().operatorId() : null);
            m.put("playerId", e.player() != null ? e.player().playerId() : null);
            m.put("transactionId", e.transactionId());
            m.put("amount", e.amount());
            m.put("roundId", e.roundId() != null ? e.roundId() : e.gameId());
            m.put("attempts", e.attempts());
            m.put("done", e.done());
            m.put("nextAttemptAt", e.nextAttemptAt());
            m.put("createdAt", e.createdAt());
            return m;
        }).toList();
        return ResponseEntity.ok(items);
    }

    @PostMapping("/outbox/{id}/retry")
    public ResponseEntity<?> outboxRetry(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @PathVariable String id
    ) {
        if (!authorized(key)) return unauthorized();
        if (outbox == null) return ResponseEntity.notFound().build();
        return outbox.retryNow(id)
                .map(e -> ResponseEntity.ok(Map.<String, Object>of(
                        "id", e.id(),
                        "done", e.done(),
                        "attempts", e.attempts(),
                        "nextAttemptAt", e.nextAttemptAt()
                )))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/ledger")
    public ResponseEntity<?> demoLedger(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestParam(defaultValue = "100") int limit
    ) {
        if (!authorized(key)) return unauthorized();
        if (demoWallet == null) return ResponseEntity.ok(List.of());
        List<InMemoryWalletAdapter.LedgerEntry> all = demoWallet.getLedger();
        int safeLimit = Math.max(1, Math.min(500, limit));
        List<InMemoryWalletAdapter.LedgerEntry> recent = new ArrayList<>(all);
        Collections.reverse(recent);
        if (recent.size() > safeLimit) {
            recent = recent.subList(0, safeLimit);
        }
        return ResponseEntity.ok(recent);
    }

    @GetMapping("/settings")
    public ResponseEntity<?> getSettings(@RequestHeader(value = "X-Admin-Key", required = false) String key) {
        if (!authorized(key)) return unauthorized();
        return ResponseEntity.ok(settingsView());
    }

    @PatchMapping("/settings")
    public ResponseEntity<?> updateSettings(
            @RequestHeader(value = "X-Admin-Key", required = false) String key,
            @RequestBody Map<String, Object> body
    ) {
        if (!authorized(key)) return unauthorized();
        try {
            BigDecimal rtp = asBigDecimal(body.get("rtp"));
            BigDecimal minBet = asBigDecimal(body.get("minBet"));
            BigDecimal maxBet = asBigDecimal(body.get("maxBet"));
            BigDecimal maxWin = asBigDecimal(body.get("maxWin"));
            Map<Difficulty, BigDecimal> diffRtps = parseDifficultyRtps(body.get("difficultyRtps"));
            gameService.updateGameSettings(rtp, minBet, maxBet, maxWin, diffRtps);
            return ResponseEntity.ok(settingsView());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    private Map<Difficulty, BigDecimal> parseDifficultyRtps(Object raw) {
        if (!(raw instanceof Map<?, ?> map)) return null;
        Map<Difficulty, BigDecimal> out = new EnumMap<>(Difficulty.class);
        for (Map.Entry<?, ?> entry : map.entrySet()) {
            if (entry.getKey() == null || entry.getValue() == null) continue;
            Difficulty d = Difficulty.fromString(entry.getKey().toString());
            BigDecimal val = asBigDecimal(entry.getValue());
            if (val != null) {
                out.put(d, val);
            }
        }
        return out;
    }

    private Map<String, Object> settingsView() {
        BigDecimal rtp = properties.getRtp();
        BigDecimal rtpPct = rtp.multiply(BigDecimal.valueOf(100)).setScale(2, RoundingMode.HALF_UP);
        Map<Difficulty, BigDecimal> effectiveDiffs = gameService.getDifficultyRtps();
        Map<String, BigDecimal> diffRtps = new LinkedHashMap<>();
        Map<String, BigDecimal> diffRtpPcts = new LinkedHashMap<>();
        Map<String, BigDecimal> diffHouseEdges = new LinkedHashMap<>();
        List<Map<String, Object>> difficultyConfigs = new ArrayList<>();

        for (Difficulty d : Difficulty.values()) {
            BigDecimal dr = effectiveDiffs.get(d);
            BigDecimal drPct = dr.multiply(BigDecimal.valueOf(100)).setScale(2, RoundingMode.HALF_UP);
            BigDecimal edge = BigDecimal.valueOf(100).subtract(drPct).setScale(2, RoundingMode.HALF_UP);
            List<BigDecimal> mults = gameService.getMultipliersForDifficulty(d);

            diffRtps.put(d.name(), dr);
            diffRtpPcts.put(d.name(), drPct);
            diffHouseEdges.put(d.name(), edge);

            Map<String, Object> info = new LinkedHashMap<>();
            info.put("id", d.name());
            info.put("label", d.getLabel());
            info.put("lanes", d.getLanes());
            info.put("rtp", dr);
            info.put("rtpPct", drPct);
            info.put("houseEdgePct", edge);
            info.put("firstMultiplier", mults.getFirst());
            info.put("maxMultiplier", mults.getLast());
            difficultyConfigs.add(info);
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("rtp", rtp);
        m.put("rtpPct", rtpPct);
        m.put("houseEdgePct", BigDecimal.valueOf(100).subtract(rtpPct).setScale(2, RoundingMode.HALF_UP));
        m.put("difficultyRtps", diffRtps);
        m.put("difficultyRtpPcts", diffRtpPcts);
        m.put("difficultyHouseEdges", diffHouseEdges);
        m.put("difficultyConfigs", difficultyConfigs);
        m.put("minBet", properties.getMinBet());
        m.put("maxBet", properties.getMaxBet());
        m.put("maxWin", properties.getMaxWin());
        m.put("demoStartingBalance", properties.getDemoStartingBalance());
        m.put("currency", properties.getCurrency());
        m.put("historyLimit", properties.getHistoryLimit());
        m.put("mongoConnected", gameService.isMongoConnected());
        m.put("activeSessions", gameService.getSessionCount());
        return m;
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

    private static Instant parseInstant(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return Instant.parse(value.trim());
        } catch (Exception e) {
            try {
                return LocalDate.parse(value.trim()).atStartOfDay().toInstant(ZoneOffset.UTC);
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    private static BigDecimal asBigDecimal(Object val) {
        if (val == null) return null;
        if (val instanceof BigDecimal b) return b;
        if (val instanceof Number n) return BigDecimal.valueOf(n.doubleValue());
        if (val instanceof String s && !s.isBlank()) return new BigDecimal(s.trim());
        return null;
    }

    private static BigDecimal scale2(BigDecimal v) {
        return (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal percent(BigDecimal num, BigDecimal den) {
        if (den == null || den.compareTo(BigDecimal.ZERO) == 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return num.multiply(BigDecimal.valueOf(100)).divide(den, 2, RoundingMode.HALF_UP);
    }

    private static String csv(String v) {
        if (v == null) return "";
        String escaped = v.replace("\"", "\"\"");
        return escaped.contains(",") || escaped.contains("\"") || escaped.contains("\n")
                ? "\"" + escaped + "\""
                : escaped;
    }

    private static final class BucketAcc {
        final String key;
        int rounds;
        int wins;
        int losses;
        BigDecimal totalBets = BigDecimal.ZERO;
        BigDecimal totalPayouts = BigDecimal.ZERO;

        BucketAcc(String key) {
            this.key = key;
        }

        void add(AdminRoundRecord r) {
            rounds++;
            totalBets = totalBets.add(r.betAmount());
            totalPayouts = totalPayouts.add(r.payout());
            if ("BUSTED".equalsIgnoreCase(r.status())) losses++;
            else wins++;
        }

        Map<String, Object> toMap() {
            BigDecimal houseProfit = scale2(totalBets.subtract(totalPayouts));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("key", key);
            m.put("rounds", rounds);
            m.put("wins", wins);
            m.put("losses", losses);
            m.put("totalBets", scale2(totalBets));
            m.put("totalPayouts", scale2(totalPayouts));
            m.put("houseProfit", houseProfit);
            m.put("actualRtpPct", percent(totalPayouts, totalBets));
            m.put("houseEdgePct", percent(houseProfit, totalBets));
            return m;
        }
    }

    private static final class PlayerAcc {
        final String playerId;
        final String operatorId;
        int rounds;
        int wins;
        int losses;
        BigDecimal totalBets = BigDecimal.ZERO;
        BigDecimal totalPayouts = BigDecimal.ZERO;
        Instant lastActiveAt;
        boolean hasActiveRound;

        PlayerAcc(String playerId, String operatorId) {
            this.playerId = playerId;
            this.operatorId = operatorId != null ? operatorId : "DEMO";
        }

        void add(AdminRoundRecord r) {
            rounds++;
            totalBets = totalBets.add(r.betAmount());
            totalPayouts = totalPayouts.add(r.payout());
            if ("BUSTED".equalsIgnoreCase(r.status())) losses++;
            else wins++;
            if (r.finishedAt() != null && (lastActiveAt == null || r.finishedAt().isAfter(lastActiveAt))) {
                lastActiveAt = r.finishedAt();
            }
        }

        Map<String, Object> toMap(BigDecimal demoBalance) {
            BigDecimal playerProfit = scale2(totalPayouts.subtract(totalBets));
            BigDecimal houseProfit = scale2(totalBets.subtract(totalPayouts));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("playerId", playerId);
            m.put("operatorId", operatorId);
            m.put("rounds", rounds);
            m.put("wins", wins);
            m.put("losses", losses);
            m.put("winRatePct", rounds == 0 ? BigDecimal.ZERO.setScale(2) : percent(BigDecimal.valueOf(wins), BigDecimal.valueOf(rounds)));
            m.put("totalBets", scale2(totalBets));
            m.put("totalPayouts", scale2(totalPayouts));
            m.put("playerProfit", playerProfit);
            m.put("houseProfit", houseProfit);
            m.put("demoBalance", demoBalance);
            m.put("hasActiveRound", hasActiveRound);
            m.put("lastActiveAt", lastActiveAt);
            return m;
        }
    }
}
