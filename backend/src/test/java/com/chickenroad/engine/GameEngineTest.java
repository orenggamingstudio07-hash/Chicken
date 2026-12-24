package com.chickenroad.engine;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GameEngineTest {

    private final GameEngine engine = new GameEngine(
            new BigDecimal("0.98"),
            new BigDecimal("10.00"),
            new BigDecimal("10000.00"),
            new BigDecimal("1000000.00")
    );

    @Test
    void fullSafeRunReachesGoldenEggAndPreventsFurtherActions() {
        RoundState round = new RoundState(
                "r-1",
                "p-1",
                Difficulty.EASY,
                new BigDecimal("100.00"),
                engine.getMultipliers(Difficulty.EASY),
                "srv",
                "hash",
                "cli",
                0,
                List.of(false, false, false, false, false, false, false, false,
                        false, false, false, false, false, false, false, false,
                        false, false, false, false, false, false, false, false),
                java.time.Instant.now()
        );

        for (int i = 0; i < Difficulty.EASY.getLanes(); i++) {
            engine.step(round);
        }

        assertThat(round.getStatus()).isEqualTo(RoundStatus.WON_EGG);
        assertThat(round.getCurrentStep()).isEqualTo(Difficulty.EASY.getLanes());
        assertThat(round.getPayout()).isGreaterThan(new BigDecimal("100.00"));
        assertThatThrownBy(() -> engine.cashOut(round)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> engine.step(round)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void stepIntoTrapBustsRoundWithZeroPayout() {
        RoundState round = new RoundState(
                "r-2",
                "p-1",
                Difficulty.HARDCORE,
                new BigDecimal("50.00"),
                engine.getMultipliers(Difficulty.HARDCORE),
                "srv",
                "hash",
                "cli",
                1,
                List.of(false, true, false, false, false, false, false, false,
                        false, false, false, false, false, false, false),
                java.time.Instant.now()
        );

        engine.step(round);
        assertThat(round.isActive()).isTrue();
        assertThat(round.getCurrentStep()).isEqualTo(1);

        engine.step(round);
        assertThat(round.getStatus()).isEqualTo(RoundStatus.BUSTED);
        assertThat(round.getBustLane()).isEqualTo(1);
        assertThat(round.getPayout()).isEqualByComparingTo("0.00");
    }

    @Test
    void cashOutRequiresAtLeastOneClearedStep() {
        RoundState round = engine.startRound(
                "p-1",
                new BigDecimal("100.00"),
                Difficulty.EASY,
                ProvablyFairRng.generateServerSeed(),
                "hash",
                "client",
                0
        );

        assertThatThrownBy(() -> engine.cashOut(round))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least one step");
    }
}
