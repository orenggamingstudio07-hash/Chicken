package com.chickenroad.api;

import com.chickenroad.engine.RoundStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class ApiModels {

    private ApiModels() {}

    public record DifficultyInfo(
            String id,
            String label,
            int lanes,
            int safeSlots,
            int trapSlots,
            int totalSlots,
            BigDecimal trapProbability,
            BigDecimal maxMultiplier,
            List<BigDecimal> multipliers
    ) {}

    public record ConfigResponse(
            BigDecimal rtp,
            BigDecimal minBet,
            BigDecimal maxBet,
            BigDecimal maxWin,
            BigDecimal demoStartingBalance,
            String currency,
            List<DifficultyInfo> difficulties
    ) {}

    public record FairnessView(
            String serverSeedHash,
            String clientSeed,
            long nextNonce,
            String previousServerSeed,
            String previousServerSeedHash,
            boolean canChangeSeed
    ) {}

    public record RoundView(
            String roundId,
            String difficulty,
            BigDecimal betAmount,
            RoundStatus status,
            int currentStep,
            int totalLanes,
            Integer bustLane,
            BigDecimal currentMultiplier,
            BigDecimal nextMultiplier,
            BigDecimal payout,
            BigDecimal potentialPayout,
            List<BigDecimal> multipliers,
            /**
             * Strictly NULL while status == IN_PROGRESS (zero-knowledge protection).
             * Revealed once the round finishes (CASHED_OUT, BUSTED, WON_EGG).
             */
            List<Boolean> trapMap,
            String serverSeedHash,
            /**
             * Revealed only after the player rotates the seed pair used for this round.
             */
            String revealedServerSeed,
            String clientSeed,
            long nonce,
            Instant startedAt,
            Instant finishedAt
    ) {}

    public record HistoryItem(
            String roundId,
            String difficulty,
            BigDecimal betAmount,
            RoundStatus status,
            int stepsCleared,
            int totalLanes,
            BigDecimal multiplier,
            BigDecimal payout,
            BigDecimal profit,
            String serverSeedHash,
            String revealedServerSeed,
            String clientSeed,
            long nonce,
            Instant finishedAt
    ) {}

    public record StateResponse(
            String playerId,
            String displayName,
            String operatorId,
            String cashierUrl,
            String closeUrl,
            BigDecimal balance,
            String currency,
            RoundView activeRound,
            FairnessView fairness,
            List<HistoryItem> history
    ) {}

    public record RoundActionResponse(
            BigDecimal balance,
            RoundView round,
            FairnessView fairness,
            List<HistoryItem> history
    ) {}

    public record StartRoundRequest(BigDecimal betAmount, String difficulty) {}

    public record RoundIdRequest(String roundId, Boolean carCollision) {
        public RoundIdRequest(String roundId) {
            this(roundId, null);
        }
    }

    public record ClientSeedRequest(String clientSeed) {}

    public record VerifyRequest(
            String serverSeed,
            String clientSeed,
            Long nonce,
            String difficulty
    ) {}

    public record VerifyResponse(
            String serverSeedHash,
            String clientSeed,
            long nonce,
            String difficulty,
            List<Boolean> trapMap,
            List<BigDecimal> multipliers
    ) {}

    public record ErrorResponse(String error, int status, Instant timestamp) {}
}
