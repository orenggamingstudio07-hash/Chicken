package com.chickenroad.engine;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Server-side round state. The trapMap is NEVER sent to clients while status == IN_PROGRESS.
 */
public final class RoundState {

    private final String roundId;
    private final String playerId;
    private final Difficulty difficulty;
    private final BigDecimal betAmount;
    private final List<BigDecimal> multipliers;
    private final String serverSeed;
    private final String serverSeedHash;
    private final String clientSeed;
    private final long nonce;
    private final List<Boolean> trapMap;
    private final Instant startedAt;

    private RoundStatus status;
    private int currentStep; // 0 = before lane 1, 1..lanes = cleared lane count
    private Integer bustLane; // 0-indexed lane where trap hit (only when BUSTED)
    private BigDecimal currentMultiplier;
    private BigDecimal payout;
    private Instant finishedAt;

    public RoundState(
            String roundId,
            String playerId,
            Difficulty difficulty,
            BigDecimal betAmount,
            List<BigDecimal> multipliers,
            String serverSeed,
            String serverSeedHash,
            String clientSeed,
            long nonce,
            List<Boolean> trapMap,
            Instant startedAt
    ) {
        this.roundId = roundId;
        this.playerId = playerId;
        this.difficulty = difficulty;
        this.betAmount = betAmount;
        this.multipliers = multipliers;
        this.serverSeed = serverSeed;
        this.serverSeedHash = serverSeedHash;
        this.clientSeed = clientSeed;
        this.nonce = nonce;
        this.trapMap = trapMap;
        this.startedAt = startedAt;
        this.status = RoundStatus.IN_PROGRESS;
        this.currentStep = 0;
        this.bustLane = null;
        this.currentMultiplier = BigDecimal.ONE.setScale(2);
        this.payout = BigDecimal.ZERO.setScale(2);
    }

    public String getRoundId() {
        return roundId;
    }

    public String getPlayerId() {
        return playerId;
    }

    public Difficulty getDifficulty() {
        return difficulty;
    }

    public BigDecimal getBetAmount() {
        return betAmount;
    }

    public List<BigDecimal> getMultipliers() {
        return multipliers;
    }

    public String getServerSeed() {
        return serverSeed;
    }

    public String getServerSeedHash() {
        return serverSeedHash;
    }

    public String getClientSeed() {
        return clientSeed;
    }

    public long getNonce() {
        return nonce;
    }

    public List<Boolean> getTrapMap() {
        return trapMap;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public RoundStatus getStatus() {
        return status;
    }

    public void setStatus(RoundStatus status) {
        this.status = status;
    }

    public int getCurrentStep() {
        return currentStep;
    }

    public void setCurrentStep(int currentStep) {
        this.currentStep = currentStep;
    }

    public Integer getBustLane() {
        return bustLane;
    }

    public void setBustLane(Integer bustLane) {
        this.bustLane = bustLane;
    }

    public BigDecimal getCurrentMultiplier() {
        return currentMultiplier;
    }

    public void setCurrentMultiplier(BigDecimal currentMultiplier) {
        this.currentMultiplier = currentMultiplier;
    }

    public BigDecimal getPayout() {
        return payout;
    }

    public void setPayout(BigDecimal payout) {
        this.payout = payout;
    }

    public Instant getFinishedAt() {
        return finishedAt;
    }

    public void setFinishedAt(Instant finishedAt) {
        this.finishedAt = finishedAt;
    }

    public boolean isActive() {
        return status == RoundStatus.IN_PROGRESS;
    }

    public BigDecimal getNextMultiplier() {
        if (!isActive() || currentStep >= multipliers.size()) {
            return null;
        }
        return multipliers.get(currentStep);
    }

    public BigDecimal getPotentialPayout(BigDecimal maxWin) {
        if (currentStep == 0 || !isActive()) {
            return payout;
        }
        return MultiplierCalculator.computePayout(betAmount, currentMultiplier, maxWin);
    }
}
