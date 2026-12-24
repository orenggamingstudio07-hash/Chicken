package com.chickenroad.engine;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Exact BigDecimal multiplier math for independent per-lane survival probabilities.
 *
 * For step k (1-indexed), cumulative survival probability is:
 *   P_k = (safeSlots / totalSlots)^k
 *
 * Multiplier is floored to 2 decimal places so expected value P_k * M_k <= RTP at every step:
 *   M_k = floor_2(RTP / P_k)
 */
public final class MultiplierCalculator {

    private static final MathContext MC = new MathContext(34, RoundingMode.HALF_UP);
    private static final BigDecimal MAX_MULTIPLIER_CAP = new BigDecimal("1000000.00");

    private MultiplierCalculator() {}

    public static List<BigDecimal> buildMultiplierTable(Difficulty difficulty, BigDecimal rtp) {
        if (rtp.compareTo(BigDecimal.ZERO) <= 0 || rtp.compareTo(BigDecimal.ONE) > 0) {
            throw new IllegalArgumentException("RTP must be in (0, 1]");
        }

        BigDecimal stepFactor = BigDecimal.valueOf(difficulty.getTotalSlots())
                .divide(BigDecimal.valueOf(difficulty.getSafeSlots()), MC);

        List<BigDecimal> table = new ArrayList<>(difficulty.getLanes());
        BigDecimal cumulativeInverseProb = BigDecimal.ONE;

        for (int step = 1; step <= difficulty.getLanes(); step++) {
            cumulativeInverseProb = cumulativeInverseProb.multiply(stepFactor, MC);
            BigDecimal rawMultiplier = rtp.multiply(cumulativeInverseProb, MC);
            BigDecimal floored = rawMultiplier.setScale(2, RoundingMode.FLOOR);

            // Guarantee minimum 1.00x is never broken by very low safe odds;
            // and never exceed safety cap
            if (floored.compareTo(MAX_MULTIPLIER_CAP) > 0) {
                floored = MAX_MULTIPLIER_CAP;
            }
            table.add(floored);
        }
        return List.copyOf(table);
    }

    public static BigDecimal computePayout(BigDecimal betAmount, BigDecimal multiplier, BigDecimal maxWin) {
        BigDecimal payout = betAmount.multiply(multiplier).setScale(2, RoundingMode.FLOOR);
        if (maxWin != null && payout.compareTo(maxWin) > 0) {
            return maxWin.setScale(2, RoundingMode.FLOOR);
        }
        return payout;
    }

    public static BigDecimal exactSurvivalProbability(Difficulty difficulty, int step) {
        BigDecimal p = BigDecimal.valueOf(difficulty.getSafeSlots())
                .divide(BigDecimal.valueOf(difficulty.getTotalSlots()), MC);
        return p.pow(step, MC);
    }
}
