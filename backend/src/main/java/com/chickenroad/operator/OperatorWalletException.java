package com.chickenroad.operator;

public class OperatorWalletException extends RuntimeException {

    private final boolean uncertain;
    private final boolean sessionInvalid;
    private final String errorCode;

    public OperatorWalletException(String message, boolean uncertain) {
        this(message, uncertain, false, null);
    }

    public OperatorWalletException(String message, boolean uncertain, boolean sessionInvalid, String errorCode) {
        super(message);
        this.uncertain = uncertain;
        this.sessionInvalid = sessionInvalid;
        this.errorCode = errorCode;
    }

    public boolean isUncertain() {
        return uncertain;
    }

    public boolean isSessionInvalid() {
        return sessionInvalid;
    }

    public String getErrorCode() {
        return errorCode;
    }
}
