package com.chickenroad.operator;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Self-contained Mock Operator (test money only) implementing the exact Rummy seamless-wallet contract:
 *  - Launch UI:   GET  /mock-operator/
 *  - Cashier UI:  GET  /mock-operator/cashier?playerId=...
 *  - Wallet API:  POST /mock-operator/wallet/{balance,debit,credit,rollback} (HMAC signed + idempotent!)
 */
@RestController
@RequestMapping("/mock-operator")
@ConditionalOnProperty(name = "chicken-road.operator.mock.enabled", havingValue = "true")
public class MockOperatorController {

    private static final Logger log = LoggerFactory.getLogger(MockOperatorController.class);
    public static final String OPERATOR_ID = "mock";
    private static final String WALLETS_COL = "mock_operator_wallets";
    private static final String TX_COL = "mock_operator_tx";
    private static final BigDecimal STARTING_BALANCE = new BigDecimal("10000.00");
    private static final BigDecimal TOP_UP_AMOUNT = new BigDecimal("1000.00");

    public record TxRecord(
            String transactionId,
            String playerId,
            String action,
            String type,
            BigDecimal amount,
            BigDecimal balanceAfter,
            boolean rolledBack,
            Instant timestamp
    ) {}

    private final OperatorRegistry registry;
    private final OperatorLaunchService launches;
    private final OperatorWalletClient walletClient;
    private final ObjectMapper objectMapper;
    private final String baseUrl;
    private volatile String secret;

    private final Map<String, BigDecimal> wallets = new ConcurrentHashMap<>();
    private final Map<String, TxRecord> txById = new ConcurrentHashMap<>();
    private final Set<String> rolledBackIds = ConcurrentHashMap.newKeySet();
    private final List<TxRecord> ledger = new CopyOnWriteArrayList<>();
    private MongoTemplate mongo;

    @Autowired(required = false)
    public void setMongoTemplate(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    private BigDecimal loadBalance(String playerId) {
        BigDecimal cached = wallets.get(playerId);
        if (cached != null) return cached;
        if (mongo != null) {
            try {
                Document doc = mongo.findById(playerId, Document.class, WALLETS_COL);
                if (doc != null && doc.getString("balance") != null) {
                    BigDecimal bal = new BigDecimal(doc.getString("balance")).setScale(2, RoundingMode.HALF_UP);
                    wallets.put(playerId, bal);
                    return bal;
                }
            } catch (Exception e) {
                log.warn("[MockOperator] Mongo balance load failed: {}", e.getMessage());
            }
        }
        wallets.put(playerId, STARTING_BALANCE);
        saveBalance(playerId, STARTING_BALANCE);
        return STARTING_BALANCE;
    }

    private void saveBalance(String playerId, BigDecimal balance) {
        wallets.put(playerId, balance);
        if (mongo != null) {
            try {
                mongo.save(new Document("_id", playerId)
                        .append("balance", balance.setScale(2, RoundingMode.HALF_UP).toPlainString())
                        .append("updatedAt", new Date()), WALLETS_COL);
            } catch (Exception e) {
                log.warn("[MockOperator] Mongo balance save failed: {}", e.getMessage());
            }
        }
    }

    private void saveTx(TxRecord tx) {
        ledger.add(tx);
        if (mongo != null) {
            try {
                mongo.save(new Document("_id", tx.transactionId())
                        .append("playerId", tx.playerId())
                        .append("action", tx.action())
                        .append("type", tx.type())
                        .append("amount", tx.amount().toPlainString())
                        .append("balanceAfter", tx.balanceAfter().toPlainString())
                        .append("rolledBack", tx.rolledBack())
                        .append("timestamp", Date.from(tx.timestamp())), TX_COL);
            } catch (Exception e) {
                log.warn("[MockOperator] Mongo tx save failed: {}", e.getMessage());
            }
        }
    }

    private TxRecord findTx(String txId) {
        TxRecord cached = txById.get(txId);
        if (cached != null) return cached;
        if (mongo != null) {
            try {
                Document d = mongo.findById(txId, Document.class, TX_COL);
                if (d != null) {
                    TxRecord rec = fromTxDoc(d);
                    txById.put(txId, rec);
                    return rec;
                }
            } catch (Exception e) {
                log.warn("[MockOperator] Mongo tx lookup failed: {}", e.getMessage());
            }
        }
        return null;
    }

    private List<TxRecord> loadPlayerTx(String playerId) {
        if (mongo != null) {
            try {
                Query q = Query.query(Criteria.where("playerId").is(playerId))
                        .with(Sort.by(Sort.Direction.DESC, "timestamp"))
                        .limit(25);
                List<Document> docs = mongo.find(q, Document.class, TX_COL);
                return docs.stream().map(MockOperatorController::fromTxDoc).toList();
            } catch (Exception e) {
                log.warn("[MockOperator] Mongo tx list failed: {}", e.getMessage());
            }
        }
        return ledger.stream()
                .filter(t -> t.playerId().equals(playerId))
                .sorted(Comparator.comparing(TxRecord::timestamp).reversed())
                .limit(25)
                .toList();
    }

    private static TxRecord fromTxDoc(Document d) {
        Date ts = d.getDate("timestamp");
        return new TxRecord(
                d.getString("_id"),
                d.getString("playerId"),
                d.getString("action"),
                d.getString("type"),
                new BigDecimal(d.getString("amount")),
                new BigDecimal(d.getString("balanceAfter")),
                Boolean.TRUE.equals(d.getBoolean("rolledBack")),
                ts != null ? ts.toInstant() : Instant.now()
        );
    }

    public MockOperatorController(
            OperatorRegistry registry,
            OperatorLaunchService launches,
            OperatorWalletClient walletClient,
            ObjectMapper objectMapper,
            @Value("${chicken-road.operator.mock.base-url:http://localhost:${server.port:8082}}") String baseUrl
    ) {
        this.registry = registry;
        this.launches = launches;
        this.walletClient = walletClient;
        this.objectMapper = objectMapper;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void register() {
        this.secret = OperatorRegistry.generateSecret();
        String walletUrl = baseUrl + "/mock-operator/wallet";
        String cashierUrl = baseUrl + "/mock-operator/cashier";
        registry.registerOrUpdateSystemOperator(OPERATOR_ID, "Mock Test Operator", secret, walletUrl, cashierUrl);
        walletClient.useLocalWalletUrl(OPERATOR_ID, walletUrl);
        log.warn("[MockOperator] ENABLED (test money only). Open {}/mock-operator/", baseUrl);
    }

    // ==================== LAUNCH UI ====================
    @GetMapping(value = {"", "/"}, produces = MediaType.TEXT_HTML_VALUE)
    public String launchPage() {
        return """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width,initial-scale=1" />
                  <title>Chicken Road — Mock Operator</title>
                  <style>
                    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#141824;color:#f8fafc;font-family:Inter,Segoe UI,sans-serif;padding:16px}
                    .card{width:min(420px,100%);background:#1f2536;border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,.45)}
                    h1{margin:0 0 6px;font-size:1.3rem} p{margin:0 0 18px;color:#94a3b8;font-size:.88rem;line-height:1.45}
                    label{display:block;font-size:.76rem;font-weight:700;color:#cbd5e1;margin:12px 0 5px}
                    input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#0f1320;color:#fff;font-size:.95rem}
                    button{margin-top:18px;width:100%;padding:12px;border:none;border-radius:12px;background:linear-gradient(180deg,#4ade80,#16a34a);color:#052e16;font-weight:800;font-size:1rem;cursor:pointer}
                    .links{margin-top:14px;display:flex;justify-content:space-between;font-size:.8rem}
                    a{color:#facc15;text-decoration:none}
                    .tag{display:inline-block;padding:3px 9px;border-radius:999px;background:rgba(250,204,21,.15);color:#fde047;font-size:.72rem;font-weight:700;margin-bottom:10px}
                  </style>
                </head>
                <body>
                  <div class="card">
                    <span class="tag">TEST OPERATOR · HMAC SIGNED</span>
                    <h1>Launch Chicken Road</h1>
                    <p>Starts a real seamless-wallet session (₹10,000 test money) using the exact <code>X-Rummy-*</code> signed launch &amp; debit/credit/rollback protocol.</p>
                    <form method="post" action="/mock-operator/launch">
                      <label>Operator Player ID</label>
                      <input name="playerId" value="ravi-101" required pattern="[A-Za-z0-9_.@:-]{1,64}" />
                      <label>Display Name</label>
                      <input name="displayName" value="Ravi" maxlength="24" />
                      <button type="submit">Launch Game →</button>
                    </form>
                    <div class="links">
                      <a href="/mock-operator/cashier?playerId=ravi-101">Open Cashier &amp; Ledger</a>
                      <a href="http://localhost:5174/">Open Demo Directly</a>
                    </div>
                  </div>
                </body>
                </html>
                """;
    }

    @PostMapping("/launch")
    public ResponseEntity<Void> launchSubmit(
            @RequestParam String playerId,
            @RequestParam(required = false) String displayName
    ) {
        loadBalance(playerId.trim());
        OperatorLaunchService.LaunchResult result = launches.launch(OPERATOR_ID, playerId.trim(), displayName);
        return ResponseEntity.status(HttpStatus.FOUND)
                .header(HttpHeaders.LOCATION, result.launchUrl())
                .build();
    }

    // ==================== CASHIER UI ====================
    @GetMapping(value = "/cashier", produces = MediaType.TEXT_HTML_VALUE)
    public String cashierPage(@RequestParam(defaultValue = "ravi-101") String playerId) {
        String cleanId = playerId.trim();
        BigDecimal balance = loadBalance(cleanId);
        StringBuilder rows = new StringBuilder();
        List<TxRecord> playerTx = loadPlayerTx(cleanId);

        for (TxRecord tx : playerTx) {
            rows.append("<tr><td>").append(escape(tx.action())).append("</td><td>")
                    .append(escape(tx.type())).append("</td><td>₹").append(tx.amount().toPlainString())
                    .append("</td><td>₹").append(tx.balanceAfter().toPlainString())
                    .append("</td><td style='font-family:monospace;font-size:.72rem'>").append(escape(tx.transactionId()))
                    .append("</td></tr>");
        }
        if (rows.isEmpty()) {
            rows.append("<tr><td colspan='5' style='text-align:center;color:#94a3b8'>No transactions yet</td></tr>");
        }

        return """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8" />
                  <meta name="viewport" content="width=device-width,initial-scale=1" />
                  <title>Mock Operator Cashier</title>
                  <style>
                    body{margin:0;background:#141824;color:#f8fafc;font-family:Inter,Segoe UI,sans-serif;padding:20px}
                    .wrap{max-width:780px;margin:0 auto}
                    .card{background:#1f2536;border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:20px;margin-bottom:16px}
                    .top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
                    .bal{font-size:1.8rem;font-weight:800;color:#fde047}
                    button{padding:10px 18px;border:none;border-radius:10px;background:#22c55e;color:#052e16;font-weight:800;cursor:pointer}
                    table{width:100%%;border-collapse:collapse;font-size:.84rem}
                    th,td{padding:8px 10px;border-bottom:1px solid rgba(255,255,255,.07);text-align:left}
                    th{color:#94a3b8}
                    a{color:#facc15;text-decoration:none;font-size:.84rem}
                  </style>
                </head>
                <body>
                  <div class="wrap">
                    <div class="card top">
                      <div>
                        <div style="font-size:.78rem;color:#94a3b8">Player: <strong>%s</strong></div>
                        <div class="bal">₹%s</div>
                      </div>
                      <form method="post" action="/mock-operator/cashier/topup">
                        <input type="hidden" name="playerId" value="%s" />
                        <button type="submit">+ Top Up ₹1,000</button>
                      </form>
                    </div>
                    <div class="card">
                      <h3 style="margin:0 0 10px">Seamless Wallet Transactions</h3>
                      <table>
                        <thead><tr><th>Action</th><th>Type</th><th>Amount</th><th>Balance After</th><th>Transaction ID</th></tr></thead>
                        <tbody>%s</tbody>
                      </table>
                    </div>
                    <a href="/mock-operator/">← Back to Launcher</a>
                  </div>
                </body>
                </html>
                """.formatted(escape(cleanId), balance.toPlainString(), escape(cleanId), rows);
    }

    @PostMapping("/cashier/topup")
    public ResponseEntity<Void> topUp(@RequestParam String playerId) {
        String cleanId = playerId.trim();
        synchronized (this) {
            BigDecimal updated = loadBalance(cleanId).add(TOP_UP_AMOUNT).setScale(2, RoundingMode.HALF_UP);
            saveBalance(cleanId, updated);
            saveTx(new TxRecord("TOPUP_" + UUID.randomUUID().toString().substring(0, 8),
                    cleanId, "TOPUP", "DEMO_DEPOSIT", TOP_UP_AMOUNT, updated, false, Instant.now()));
        }
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create("/mock-operator/cashier?playerId=" + cleanId))
                .build();
    }

    // ==================== SIGNED SEAMLESS WALLET API ====================
    @PostMapping("/wallet/{action}")
    public ResponseEntity<Map<String, Object>> walletCall(
            @PathVariable String action,
            HttpServletRequest request,
            @RequestBody byte[] rawBody
    ) {
        String body = new String(rawBody, StandardCharsets.UTF_8);
        String opHeader = request.getHeader(RequestSignature.OPERATOR_HEADER);
        if (!OPERATOR_ID.equals(opHeader) || !RequestSignature.verify(
                secret,
                request.getHeader(RequestSignature.TIMESTAMP_HEADER),
                body,
                request.getHeader(RequestSignature.SIGNATURE_HEADER),
                Instant.now()
        )) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("status", "REJECTED", "message", "Invalid HMAC signature"));
        }

        JsonNode json;
        try {
            json = objectMapper.readTree(body);
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("status", "REJECTED"));
        }

        String playerId = json.path("playerId").asText(null);
        String txId = json.path("transactionId").asText(null);
        String type = json.path("type").asText(action.toUpperCase(Locale.ROOT));
        if (playerId == null || playerId.isBlank()) {
            return ResponseEntity.ok(Map.of("status", "PLAYER_NOT_FOUND"));
        }

        synchronized (this) {
            BigDecimal current = loadBalance(playerId);
            return switch (action.toLowerCase(Locale.ROOT)) {
                case "balance" -> reply("OK", current);

                case "debit" -> {
                    if (txId == null || txId.isBlank()) yield reply("REJECTED", current);
                    if (rolledBackIds.contains(txId) || findTx("RB_" + txId) != null) yield reply("REJECTED", current);
                    if (findTx(txId) != null) yield reply("OK", current); // Idempotent!
                    BigDecimal amount = parseAmount(json);
                    if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) yield reply("REJECTED", current);
                    if (current.compareTo(amount) < 0) yield reply("INSUFFICIENT_FUNDS", current);

                    BigDecimal updated = current.subtract(amount).setScale(2, RoundingMode.HALF_UP);
                    saveBalance(playerId, updated);
                    TxRecord rec = new TxRecord(txId, playerId, "DEBIT", type, amount, updated, false, Instant.now());
                    txById.put(txId, rec);
                    saveTx(rec);
                    yield reply("OK", updated);
                }

                case "credit" -> {
                    if (txId == null || txId.isBlank()) yield reply("REJECTED", current);
                    if (findTx(txId) != null) yield reply("OK", current); // Idempotent!
                    BigDecimal amount = parseAmount(json);
                    if (amount == null || amount.compareTo(BigDecimal.ZERO) < 0) yield reply("REJECTED", current);

                    BigDecimal updated = current.add(amount).setScale(2, RoundingMode.HALF_UP);
                    saveBalance(playerId, updated);
                    TxRecord rec = new TxRecord(txId, playerId, "CREDIT", type, amount, updated, false, Instant.now());
                    txById.put(txId, rec);
                    saveTx(rec);
                    yield reply("OK", updated);
                }

                case "rollback" -> {
                    if (txId == null || txId.isBlank()) yield reply("REJECTED", current);
                    if (!rolledBackIds.add(txId) || findTx("RB_" + txId) != null) yield reply("OK", current);
                    TxRecord original = findTx(txId);
                    if (original == null) {
                        // Tombstone unknown id so any late debit with that id is refused
                        TxRecord tombstone = new TxRecord("RB_" + txId, playerId, "ROLLBACK_TOMBSTONE",
                                "ROLLBACK", BigDecimal.ZERO.setScale(2), current, true, Instant.now());
                        txById.put(tombstone.transactionId(), tombstone);
                        saveTx(tombstone);
                        yield reply("OK", current);
                    }
                    BigDecimal updated = current.add(original.amount()).setScale(2, RoundingMode.HALF_UP);
                    saveBalance(playerId, updated);
                    TxRecord rb = new TxRecord("RB_" + txId, playerId, "ROLLBACK", "ROLLBACK",
                            original.amount(), updated, true, Instant.now());
                    txById.put(rb.transactionId(), rb);
                    saveTx(rb);
                    yield reply("OK", updated);
                }

                default -> ResponseEntity.ok(Map.of("status", "REJECTED"));
            };
        }
    }

    private static ResponseEntity<Map<String, Object>> reply(String status, BigDecimal balance) {
        return ResponseEntity.ok(Map.of(
                "status", status,
                "balance", balance.setScale(2, RoundingMode.HALF_UP).toPlainString()
        ));
    }

    private static BigDecimal parseAmount(JsonNode json) {
        if (!json.hasNonNull("amount")) return null;
        try {
            return new BigDecimal(json.get("amount").asText()).setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }
}
