package com.chickenroad.wallet;

import java.math.BigDecimal;

/**
 * Abstraction for player wallet operations.
 * Swap InMemoryWalletAdapter for an operator seamless-wallet / MongoDB ledger implementation in production.
 */
public interface WalletAdapter {

    BigDecimal getBalance(String playerId);

    BigDecimal debit(String playerId, BigDecimal amount, String referenceId, String reason);

    BigDecimal credit(String playerId, BigDecimal amount, String referenceId, String reason);

    BigDecimal resetDemoBalance(String playerId, BigDecimal targetBalance);
}
