package com.chickenroad.engine;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Pure server-authoritative round state machine.
 * Free of Spring, HTTP, and database dependencies so it can be reused directly inside any operator gateway.
 */
public class GameEngine {

    private volatile BigDecimal rtp;
    private volatile BigDecimal minBet;
    private volatile BigDecimal maxBet;
    private volatile BigDecimal maxWin;
    private final Map<Difficulty, BigDecimal> difficultyRtps = new ConcurrentHashMap<>();

    public GameEngine(BigDecimal rtp, BigDecimal minBet, BigDecimal maxBet, BigDecimal maxWin) {
        this.rtp = rtp;
        this.minBet = minBet;
        this.maxBet = maxBet;
        this.maxWin = maxWin;
    }

    public synchronized void updateSettings(BigDecimal rtp, BigDecimal minBet, BigDecimal maxBet, BigDecimal maxWin) {
        updateSettings(rtp, minBet, maxBet, maxWin, null);
    }

    public synchronized void updateSettings(
            BigDecimal rtp,
            BigDecimal minBet,
            BigDecimal maxBet,
            BigDecimal maxWin,
            Map<Difficulty, BigDecimal> perDifficultyRtps
    ) {
        this.rtp = rtp;
        this.minBet = minBet;
        this.maxBet = maxBet;
        this.maxWin = maxWin;
        if (perDifficultyRtps != null) {
            for (Difficulty d : Difficulty.values()) {
                BigDecimal val = perDifficultyRtps.get(d);
                if (val != null) {
                    this.difficultyRtps.put(d, val);
                }
            }
        }
    }

    public BigDecimal getRtp(Difficulty difficulty) {
        if (difficulty == null) return rtp;
        return difficultyRtps.getOrDefault(difficulty, rtp);
    }

    public Map<Difficulty, BigDecimal> getDifficultyRtps() {
        Map<Difficulty, BigDecimal> snapshot = new EnumMap<>(Difficulty.class);
        for (Difficulty d : Difficulty.values()) {
            snapshot.put(d, getRtp(d));
        }
        return snapshot;
    }

    public List<BigDecimal> getMultipliers(Difficulty difficulty) {
        return MultiplierCalculator.buildMultiplierTable(difficulty, getRtp(difficulty));
    }

    public RoundState startRound(
            String playerId,
            BigDecimal rawBetAmount,
            Difficulty difficulty,
            String serverSeed,
            String serverSeedHash,
            String clientSeed,
            long nonce
    ) {
        if (rawBetAmount == null) {
            throw new IllegalArgumentException("Bet amount is required");
        }
        BigDecimal betAmount = rawBetAmount.setScale(2, RoundingMode.HALF_UP);
        if (betAmount.compareTo(minBet) < 0 || betAmount.compareTo(maxBet) > 0) {
            throw new IllegalArgumentException(
                    "Bet amount must be between " + minBet + " and " + maxBet
            );
        }

        List<BigDecimal> multipliers = getMultipliers(difficulty);
        List<Boolean> trapMap = ProvablyFairRng.generateTrapMap(serverSeed, clientSeed, nonce, difficulty);

        return new RoundState(
                UUID.randomUUID().toString(),
                playerId,
                difficulty,
                betAmount,
                multipliers,
                serverSeed,
                serverSeedHash,
                clientSeed,
                nonce,
                trapMap,
                Instant.now()
        );
    }

    public void step(RoundState round) {
        step(round, false);
    }

    public void step(RoundState round, boolean carCollision) {
        if (!round.isActive()) {
            throw new IllegalStateException("Round is already finished");
        }

        int nextLaneIndex = round.getCurrentStep();
        if (nextLaneIndex >= round.getDifficulty().getLanes()) {
            throw new IllegalStateException("No lanes remaining");
        }

        // Provably-fair RNG trap check remains intact; carCollision also busts on highway timing hit
        boolean hitTrap = carCollision || round.getTrapMap().get(nextLaneIndex);
        if (hitTrap) {
            round.setStatus(RoundStatus.BUSTED);
            round.setBustLane(nextLaneIndex);
            round.setPayout(BigDecimal.ZERO.setScale(2));
            round.setFinishedAt(Instant.now());
            return;
        }

        int cleared = nextLaneIndex + 1;
        BigDecimal newMultiplier = round.getMultipliers().get(nextLaneIndex);
        round.setCurrentStep(cleared);
        round.setCurrentMultiplier(newMultiplier);

        // Reached the Golden Egg on the final lane -> auto-win!
        if (cleared == round.getDifficulty().getLanes()) {
            BigDecimal payout = MultiplierCalculator.computePayout(round.getBetAmount(), newMultiplier, maxWin);
            round.setStatus(RoundStatus.WON_EGG);
            round.setPayout(payout);
            round.setFinishedAt(Instant.now());
        }
    }

    public void cashOut(RoundState round) {
        if (!round.isActive()) {
            throw new IllegalStateException("Round is already finished");
        }
        if (round.getCurrentStep() == 0) {
            throw new IllegalStateException("Take at least one step before cashing out");
        }

        BigDecimal payout = MultiplierCalculator.computePayout(
                round.getBetAmount(),
                round.getCurrentMultiplier(),
                maxWin
        );
        round.setStatus(RoundStatus.CASHED_OUT);
        round.setPayout(payout);
        round.setFinishedAt(Instant.now());
    }

    public BigDecimal getRtp() {
        return rtp;
    }

    public BigDecimal getMinBet() {
        return minBet;
    }

    public BigDecimal getMaxBet() {
        return maxBet;
    }

    public BigDecimal getMaxWin() {
        return maxWin;
    }
}
