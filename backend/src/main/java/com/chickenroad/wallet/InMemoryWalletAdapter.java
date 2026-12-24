package com.chickenroad.wallet;

import com.chickenroad.config.ChickenRoadProperties;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Component
public class InMemoryWalletAdapter implements WalletAdapter {

    public record LedgerEntry(
            String playerId,
            String type,
            BigDecimal amount,
            BigDecimal balanceAfter,
            String referenceId,
            String reason,
            Instant timestamp
    ) {}

    private final BigDecimal defaultBalance;
    private final Map<String, BigDecimal> balances = new ConcurrentHashMap<>();
    private final Set<String> processedRefs = ConcurrentHashMap.newKeySet();
    private final List<LedgerEntry> ledger = new CopyOnWriteArrayList<>();

    public InMemoryWalletAdapter(ChickenRoadProperties properties) {
        this.defaultBalance = properties.getDemoStartingBalance().setScale(2, RoundingMode.HALF_UP);
    }

    @Override
    public BigDecimal getBalance(String playerId) {
        return balances.computeIfAbsent(playerId, id -> defaultBalance);
    }

    @Override
    public synchronized BigDecimal debit(String playerId, BigDecimal amount, String referenceId, String reason) {
        String key = playerId + ":DEBIT:" + referenceId;
        BigDecimal current = getBalance(playerId);
        if (processedRefs.contains(key)) {
            return current;
        }
        BigDecimal normalized = amount.setScale(2, RoundingMode.HALF_UP);
        if (normalized.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Debit amount must be positive");
        }
        if (current.compareTo(normalized) < 0) {
            throw new IllegalStateException("Insufficient balance");
        }
        BigDecimal updated = current.subtract(normalized).setScale(2, RoundingMode.HALF_UP);
        balances.put(playerId, updated);
        processedRefs.add(key);
        ledger.add(new LedgerEntry(playerId, "DEBIT", normalized, updated, referenceId, reason, Instant.now()));
        return updated;
    }

    @Override
    public synchronized BigDecimal credit(String playerId, BigDecimal amount, String referenceId, String reason) {
        String key = playerId + ":CREDIT:" + referenceId;
        BigDecimal current = getBalance(playerId);
        if (processedRefs.contains(key)) {
            return current;
        }
        BigDecimal normalized = amount.setScale(2, RoundingMode.HALF_UP);
        if (normalized.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Credit amount must be non-negative");
        }
        BigDecimal updated = current.add(normalized).setScale(2, RoundingMode.HALF_UP);
        balances.put(playerId, updated);
        processedRefs.add(key);
        ledger.add(new LedgerEntry(playerId, "CREDIT", normalized, updated, referenceId, reason, Instant.now()));
        return updated;
    }

    @Override
    public synchronized BigDecimal resetDemoBalance(String playerId, BigDecimal targetBalance) {
        BigDecimal normalized = targetBalance.setScale(2, RoundingMode.HALF_UP);
        balances.put(playerId, normalized);
        ledger.add(new LedgerEntry(playerId, "RESET", normalized, normalized, "demo-" + Instant.now().toEpochMilli(), "DEMO_RESET", Instant.now()));
        return normalized;
    }

    public List<LedgerEntry> getLedger() {
        return List.copyOf(ledger);
    }
}
