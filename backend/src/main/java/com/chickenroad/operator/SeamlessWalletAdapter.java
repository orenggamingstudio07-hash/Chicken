package com.chickenroad.operator;

import com.chickenroad.wallet.InMemoryWalletAdapter;
import com.chickenroad.wallet.WalletAdapter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Primary WalletAdapter routing across all 3 modes (exact Rummy parity):
 *  1. Operations 2051/2052 player (has ProviderSession) -> OperationsWalletClient (X-Internal-Key) + Outbox
 *  2. Direct B2B / Mock Operator player ("P_...")        -> OperatorWalletClient (X-Rummy-*) + Outbox
 *  3. Local demo player                                  -> InMemoryWalletAdapter
 */
@Primary
@Component
public class SeamlessWalletAdapter implements WalletAdapter {

    private static final Logger log = LoggerFactory.getLogger(SeamlessWalletAdapter.class);

    private final InMemoryWalletAdapter demoWallet;
    private final OperatorRegistry registry;
    private final OperatorWalletClient directClient;
    private final OperatorWalletOutbox outbox;
    private OperationsWalletClient operationsClient;
    private ProviderSessionStore sessionStore;
    private final Map<String, BigDecimal> lastKnownBalances = new ConcurrentHashMap<>();

    public SeamlessWalletAdapter(
            InMemoryWalletAdapter demoWallet,
            OperatorRegistry registry,
            OperatorWalletClient directClient,
            OperatorWalletOutbox outbox
    ) {
        this.demoWallet = demoWallet;
        this.registry = registry;
        this.directClient = directClient;
        this.outbox = outbox;
    }

    @Autowired(required = false)
    public void setOperationsClient(OperationsWalletClient operationsClient) {
        this.operationsClient = operationsClient;
    }

    @Autowired(required = false)
    public void setSessionStore(ProviderSessionStore sessionStore) {
        this.sessionStore = sessionStore;
    }

    @Override
    public BigDecimal getBalance(String playerId) {
        if (!OperatorRegistry.isOperatorPlayer(playerId)) {
            return demoWallet.getBalance(playerId);
        }

        Optional<ProviderSessionStore.ProviderSession> opsSession = findOpsSession(playerId);
        if (opsSession.isPresent() && operationsClient != null && operationsClient.isConfigured()) {
            ProviderSessionStore.ProviderSession s = opsSession.get();
            try {
                OperationsWalletClient.Reply reply = operationsClient.getBalance(s.sessionToken(), s.partnerCode());
                if (reply.ok() && reply.balance() != null) {
                    lastKnownBalances.put(playerId, reply.balance());
                    return reply.balance();
                }
            } catch (OperatorWalletException e) {
                log.warn("[SeamlessWallet] Operations balance check failed for {}: {}", playerId, e.getMessage());
            }
            return lastKnownBalances.getOrDefault(playerId, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        }

        OperatorRegistry.PlayerRef player = requireOperatorPlayer(playerId);
        try {
            OperatorWalletClient.Reply reply = directClient.balance(player);
            if (reply.ok() && reply.balance() != null) {
                lastKnownBalances.put(playerId, reply.balance());
                return reply.balance();
            }
        } catch (OperatorWalletException e) {
            log.warn("[SeamlessWallet] Direct balance check failed for {}: {}", playerId, e.getMessage());
        }
        return lastKnownBalances.getOrDefault(playerId, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
    }

    @Override
    public BigDecimal debit(String playerId, BigDecimal amount, String referenceId, String reason) {
        if (!OperatorRegistry.isOperatorPlayer(playerId)) {
            return demoWallet.debit(playerId, amount, referenceId, reason);
        }
        OperatorRegistry.PlayerRef player = requireOperatorPlayer(playerId);
        String txId = "BET_" + referenceId;

        Optional<ProviderSessionStore.ProviderSession> opsSession = findOpsSession(playerId);
        if (opsSession.isPresent()) {
            return debitViaOperations(player, opsSession.get(), txId, amount, referenceId, reason);
        }
        return debitViaDirect(player, txId, amount, referenceId, reason);
    }

    @Override
    public BigDecimal credit(String playerId, BigDecimal amount, String referenceId, String reason) {
        if (!OperatorRegistry.isOperatorPlayer(playerId)) {
            return demoWallet.credit(playerId, amount, referenceId, reason);
        }
        OperatorRegistry.PlayerRef player = requireOperatorPlayer(playerId);
        String txId = "WIN_" + referenceId;

        Optional<ProviderSessionStore.ProviderSession> opsSession = findOpsSession(playerId);
        if (opsSession.isPresent()) {
            return creditViaOperations(player, opsSession.get(), txId, amount, referenceId, reason);
        }
        return creditViaDirect(player, txId, amount, referenceId, reason);
    }

    @Override
    public BigDecimal resetDemoBalance(String playerId, BigDecimal targetBalance) {
        if (OperatorRegistry.isOperatorPlayer(playerId)) {
            throw new IllegalStateException("Balance is managed by your operator cashier");
        }
        return demoWallet.resetDemoBalance(playerId, targetBalance);
    }

    // ==================== Operations 2052 ====================
    private BigDecimal debitViaOperations(
            OperatorRegistry.PlayerRef player,
            ProviderSessionStore.ProviderSession s,
            String txId, BigDecimal amount, String roundId, String reason
    ) {
        if (operationsClient == null || !operationsClient.isConfigured()) {
            throw new IllegalStateException("Operations wallet is not configured");
        }
        try {
            OperationsWalletClient.Reply reply = operationsClient.creditTransfer(
                    new OperationsWalletClient.TransferRequest(
                            s.sessionToken(), s.partnerCode(), s.userId(), s.gid(),
                            amount, BigDecimal.ZERO,
                            OperationsWalletClient.GAME_TYPE_SPIN, txId,
                            OperationsWalletClient.TTYPE_PLAY, roundId
                    )
            );
            if (!reply.ok()) {
                if (reply.sessionInvalid()) {
                    throw new IllegalStateException("Your game session has expired. Please relaunch from your lobby.");
                }
                if (reply.insufficientFunds()) {
                    throw new IllegalStateException("Insufficient balance in your account");
                }
                throw new IllegalStateException(reply.rawMessage() != null ? reply.rawMessage() : "Bet rejected by provider");
            }
            BigDecimal bal = reply.balance() != null
                    ? reply.balance()
                    : lastKnownBalances.getOrDefault(player.playerId(), BigDecimal.ZERO).subtract(amount).setScale(2, RoundingMode.HALF_UP);
            lastKnownBalances.put(player.playerId(), bal);
            return bal;
        } catch (OperatorWalletException e) {
            if (e.isUncertain()) {
                // Queue automatic ttype=2 refund so the player is never silently debited!
                outbox.enqueueOperationsTransfer(
                        player, s, "RF_" + txId, amount, BigDecimal.ZERO,
                        OperationsWalletClient.GAME_TYPE_REFUND, OperationsWalletClient.TTYPE_REFUND,
                        roundId, "GAME_ABORT_REFUND", "Auto-refund for uncertain bet " + txId, e.getMessage()
                );
            }
            throw new IllegalStateException("Wallet temporarily unavailable. Please try again.");
        }
    }

    private BigDecimal creditViaOperations(
            OperatorRegistry.PlayerRef player,
            ProviderSessionStore.ProviderSession s,
            String txId, BigDecimal amount, String roundId, String reason
    ) {
        if (operationsClient == null || !operationsClient.isConfigured()) {
            outbox.enqueueOperationsTransfer(
                    player, s, txId, BigDecimal.ZERO, amount,
                    OperationsWalletClient.GAME_TYPE_SPIN, OperationsWalletClient.TTYPE_PLAY,
                    roundId, "GAME_WIN", "Chicken Road win " + reason, "Operations not configured"
            );
            return optimisticAdd(player.playerId(), amount);
        }
        try {
            OperationsWalletClient.Reply reply = operationsClient.creditTransfer(
                    new OperationsWalletClient.TransferRequest(
                            s.sessionToken(), s.partnerCode(), s.userId(), s.gid(),
                            BigDecimal.ZERO, amount,
                            OperationsWalletClient.GAME_TYPE_SPIN, txId,
                            OperationsWalletClient.TTYPE_PLAY, roundId
                    )
            );
            if (reply.ok()) {
                BigDecimal bal = reply.balance() != null
                        ? reply.balance()
                        : optimisticAdd(player.playerId(), amount);
                lastKnownBalances.put(player.playerId(), bal);
                return bal;
            }
            outbox.enqueueOperationsTransfer(
                    player, s, txId, BigDecimal.ZERO, amount,
                    OperationsWalletClient.GAME_TYPE_SPIN, OperationsWalletClient.TTYPE_PLAY,
                    roundId, "GAME_WIN", "Chicken Road win " + reason,
                    reply.rawMessage() != null ? reply.rawMessage() : "Operations returned failure"
            );
        } catch (OperatorWalletException e) {
            outbox.enqueueOperationsTransfer(
                    player, s, txId, BigDecimal.ZERO, amount,
                    OperationsWalletClient.GAME_TYPE_SPIN, OperationsWalletClient.TTYPE_PLAY,
                    roundId, "GAME_WIN", "Chicken Road win " + reason, e.getMessage()
            );
        }
        return optimisticAdd(player.playerId(), amount);
    }

    // ==================== Direct B2B (X-Rummy-*) ====================
    private BigDecimal debitViaDirect(
            OperatorRegistry.PlayerRef player, String txId, BigDecimal amount, String referenceId, String reason
    ) {
        try {
            OperatorWalletClient.Reply reply = directClient.debit(
                    player, txId, amount, referenceId, "GAME_ENTRY_STAKE", "Chicken Road bet " + reason
            );
            if (!reply.ok()) {
                throw new IllegalStateException(switch (reply.status()) {
                    case INSUFFICIENT_FUNDS -> "Insufficient balance in your account";
                    case PLAYER_BLOCKED -> "Account is blocked from playing";
                    case PLAYER_NOT_FOUND -> "Player account not found";
                    default -> "Bet rejected by operator (" + reply.status() + ")";
                });
            }
            BigDecimal bal = reply.balance() != null
                    ? reply.balance()
                    : lastKnownBalances.getOrDefault(player.playerId(), BigDecimal.ZERO).subtract(amount).setScale(2, RoundingMode.HALF_UP);
            lastKnownBalances.put(player.playerId(), bal);
            return bal;
        } catch (OperatorWalletException e) {
            if (e.isUncertain()) {
                outbox.enqueue(OperatorWalletOutbox.Kind.ROLLBACK, player, txId, amount, referenceId,
                        "ROLLBACK", "Rollback of unconfirmed bet " + txId, e.getMessage());
            }
            throw new IllegalStateException("Wallet temporarily unavailable. Please try again.");
        }
    }

    private BigDecimal creditViaDirect(
            OperatorRegistry.PlayerRef player, String txId, BigDecimal amount, String referenceId, String reason
    ) {
        try {
            OperatorWalletClient.Reply reply = directClient.credit(
                    player, txId, amount, referenceId, "GAME_WIN", "Chicken Road payout " + reason
            );
            if (reply.ok()) {
                BigDecimal bal = reply.balance() != null
                        ? reply.balance()
                        : optimisticAdd(player.playerId(), amount);
                lastKnownBalances.put(player.playerId(), bal);
                return bal;
            }
            outbox.enqueue(OperatorWalletOutbox.Kind.CREDIT, player, txId, amount, referenceId,
                    "GAME_WIN", "Chicken Road payout " + reason, "Operator returned " + reply.status());
        } catch (OperatorWalletException e) {
            outbox.enqueue(OperatorWalletOutbox.Kind.CREDIT, player, txId, amount, referenceId,
                    "GAME_WIN", "Chicken Road payout " + reason, e.getMessage());
        }
        return optimisticAdd(player.playerId(), amount);
    }

    private BigDecimal optimisticAdd(String playerId, BigDecimal amount) {
        BigDecimal bal = lastKnownBalances.getOrDefault(playerId, BigDecimal.ZERO)
                .add(amount).setScale(2, RoundingMode.HALF_UP);
        lastKnownBalances.put(playerId, bal);
        return bal;
    }

    private Optional<ProviderSessionStore.ProviderSession> findOpsSession(String playerId) {
        return sessionStore != null ? sessionStore.find(playerId) : Optional.empty();
    }

    private OperatorRegistry.PlayerRef requireOperatorPlayer(String playerId) {
        return registry.findPlayer(playerId)
                .orElseThrow(() -> new IllegalStateException("Operator session not found. Please relaunch the game."));
    }
}
