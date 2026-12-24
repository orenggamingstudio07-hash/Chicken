package com.chickenroad.engine;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class MultiplierCalculatorTest {

    @Test
    void expectedValueNeverExceedsConfiguredRtpForAllDifficultiesAndSteps() {
        BigDecimal rtp = new BigDecimal("0.98");

        for (Difficulty difficulty : Difficulty.values()) {
            List<BigDecimal> multipliers = MultiplierCalculator.buildMultiplierTable(difficulty, rtp);
            assertThat(multipliers).hasSize(difficulty.getLanes());

            BigDecimal previous = BigDecimal.ONE;
            for (int step = 1; step <= difficulty.getLanes(); step++) {
                BigDecimal mult = multipliers.get(step - 1);
                BigDecimal survivalProb = MultiplierCalculator.exactSurvivalProbability(difficulty, step);
                BigDecimal ev = survivalProb.multiply(mult);

                assertThat(mult)
                        .as("%s step %d multiplier should increase", difficulty, step)
                        .isGreaterThanOrEqualTo(previous);
                assertThat(ev)
                        .as("%s step %d EV=%s must not exceed RTP=%s", difficulty, step, ev, rtp)
                        .isLessThanOrEqualTo(rtp.add(new BigDecimal("0.0000001")));

                previous = mult;
            }
        }
    }

    @Test
    void computePayoutFloorsAndRespectsMaxWinCap() {
        BigDecimal payout = MultiplierCalculator.computePayout(
                new BigDecimal("100.00"),
                new BigDecimal("1.239"),
                new BigDecimal("500.00")
        );
        assertThat(payout).isEqualByComparingTo("123.90");

        BigDecimal capped = MultiplierCalculator.computePayout(
                new BigDecimal("1000.00"),
                new BigDecimal("999.00"),
                new BigDecimal("100000.00")
        );
        assertThat(capped).isEqualByComparingTo("100000.00");
    }
}
