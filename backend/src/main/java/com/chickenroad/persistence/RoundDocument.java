package com.chickenroad.persistence;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Persisted completed Chicken Road round stored in MongoDB database "chicken", collection "rounds".
 */
@Document(collection = "rounds")
@CompoundIndex(name = "idx_player_finished", def = "{'playerId': 1, 'finishedAt': -1}")
public class RoundDocument {

    @Id
    private String roundId;
    private String playerId;
    private String difficulty;
    private BigDecimal betAmount;
    private String status;
    private int stepsCleared;
    private int totalLanes;
    private BigDecimal multiplier;
    private BigDecimal payout;
    private BigDecimal profit;
    private List<Boolean> trapMap;
    private String serverSeedHash;
    private String clientSeed;
    private long nonce;
    private Instant startedAt;
    private Instant finishedAt;

    public RoundDocument() {}

    public String getRoundId() { return roundId; }
    public void setRoundId(String roundId) { this.roundId = roundId; }
    public String getPlayerId() { return playerId; }
    public void setPlayerId(String playerId) { this.playerId = playerId; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }
    public BigDecimal getBetAmount() { return betAmount; }
    public void setBetAmount(BigDecimal betAmount) { this.betAmount = betAmount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public int getStepsCleared() { return stepsCleared; }
    public void setStepsCleared(int stepsCleared) { this.stepsCleared = stepsCleared; }
    public int getTotalLanes() { return totalLanes; }
    public void setTotalLanes(int totalLanes) { this.totalLanes = totalLanes; }
    public BigDecimal getMultiplier() { return multiplier; }
    public void setMultiplier(BigDecimal multiplier) { this.multiplier = multiplier; }
    public BigDecimal getPayout() { return payout; }
    public void setPayout(BigDecimal payout) { this.payout = payout; }
    public BigDecimal getProfit() { return profit; }
    public void setProfit(BigDecimal profit) { this.profit = profit; }
    public List<Boolean> getTrapMap() { return trapMap; }
    public void setTrapMap(List<Boolean> trapMap) { this.trapMap = trapMap; }
    public String getServerSeedHash() { return serverSeedHash; }
    public void setServerSeedHash(String serverSeedHash) { this.serverSeedHash = serverSeedHash; }
    public String getClientSeed() { return clientSeed; }
    public void setClientSeed(String clientSeed) { this.clientSeed = clientSeed; }
    public long getNonce() { return nonce; }
    public void setNonce(long nonce) { this.nonce = nonce; }
    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }
    public Instant getFinishedAt() { return finishedAt; }
    public void setFinishedAt(Instant finishedAt) { this.finishedAt = finishedAt; }
}
