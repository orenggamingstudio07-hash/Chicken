package com.chickenroad.operator;

import java.time.Instant;

public class OperatorRecord {

    private String id;
    private String name;
    private String secret;
    private String walletUrl;
    private String cashierUrl;
    private boolean enabled;
    private Instant createdAt;
    private Instant updatedAt;

    public OperatorRecord(String id, String name, String secret, String walletUrl, String cashierUrl,
                          boolean enabled, Instant createdAt, Instant updatedAt) {
        this.id = id;
        this.name = name;
        this.secret = secret;
        this.walletUrl = walletUrl;
        this.cashierUrl = cashierUrl;
        this.enabled = enabled;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSecret() { return secret; }
    public void setSecret(String secret) { this.secret = secret; }
    public String getWalletUrl() { return walletUrl; }
    public void setWalletUrl(String walletUrl) { this.walletUrl = walletUrl; }
    public String getCashierUrl() { return cashierUrl; }
    public void setCashierUrl(String cashierUrl) { this.cashierUrl = cashierUrl; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
