package com.chickenroad.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.List;

@ConfigurationProperties(prefix = "chicken-road")
public class ChickenRoadProperties {

    private BigDecimal rtp = new BigDecimal("0.98");
    private BigDecimal minBet = new BigDecimal("10.00");
    private BigDecimal maxBet = new BigDecimal("10000.00");
    private BigDecimal maxWin = new BigDecimal("1000000.00");
    private BigDecimal demoStartingBalance = new BigDecimal("10000.00");
    private String currency = "INR";
    private int historyLimit = 50;
    private List<String> allowedOrigins = List.of("http://localhost:5174", "http://127.0.0.1:5174");

    public BigDecimal getRtp() {
        return rtp;
    }

    public void setRtp(BigDecimal rtp) {
        this.rtp = rtp;
    }

    public BigDecimal getMinBet() {
        return minBet;
    }

    public void setMinBet(BigDecimal minBet) {
        this.minBet = minBet;
    }

    public BigDecimal getMaxBet() {
        return maxBet;
    }

    public void setMaxBet(BigDecimal maxBet) {
        this.maxBet = maxBet;
    }

    public BigDecimal getMaxWin() {
        return maxWin;
    }

    public void setMaxWin(BigDecimal maxWin) {
        this.maxWin = maxWin;
    }

    public BigDecimal getDemoStartingBalance() {
        return demoStartingBalance;
    }

    public void setDemoStartingBalance(BigDecimal demoStartingBalance) {
        this.demoStartingBalance = demoStartingBalance;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public int getHistoryLimit() {
        return historyLimit;
    }

    public void setHistoryLimit(int historyLimit) {
        this.historyLimit = historyLimit;
    }

    public List<String> getAllowedOrigins() {
        return allowedOrigins;
    }

    public void setAllowedOrigins(List<String> allowedOrigins) {
        this.allowedOrigins = allowedOrigins;
    }
}
