package com.chickenroad.engine;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class ProvablyFairRngTest {

    @Test
    void trapMapIsDeterministicForSameInputs() {
        String serverSeed = ProvablyFairRng.generateServerSeed();
        String clientSeed = "player-seed-abc";

        List<Boolean> first = ProvablyFairRng.generateTrapMap(serverSeed, clientSeed, 42, Difficulty.MEDIUM);
        List<Boolean> second = ProvablyFairRng.generateTrapMap(serverSeed, clientSeed, 42, Difficulty.MEDIUM);
        List<Boolean> differentNonce = ProvablyFairRng.generateTrapMap(serverSeed, clientSeed, 43, Difficulty.MEDIUM);

        assertThat(first).isEqualTo(second);
        assertThat(first).hasSize(Difficulty.MEDIUM.getLanes());
        assertThat(ProvablyFairRng.sha256Hex(serverSeed)).hasSize(64);
        assertThat(differentNonce).hasSize(Difficulty.MEDIUM.getLanes());
    }

    @Test
    void observedTrapRateMatchesTheoreticalProbability() {
        String serverSeed = "fixed-test-server-seed-for-distribution";
        String clientSeed = "fixed-test-client-seed";
        int totalLanes = 0;
        int traps = 0;

        // 1000 rounds * 20 lanes = 20,000 samples for HARD (trap prob = 10/25 = 0.40)
        for (int nonce = 0; nonce < 1000; nonce++) {
            List<Boolean> map = ProvablyFairRng.generateTrapMap(serverSeed, clientSeed, nonce, Difficulty.HARD);
            for (boolean isTrap : map) {
                totalLanes++;
                if (isTrap) traps++;
            }
        }

        double observedRate = (double) traps / totalLanes;
        assertThat(observedRate).isCloseTo(0.40, within(0.02));
    }
}
