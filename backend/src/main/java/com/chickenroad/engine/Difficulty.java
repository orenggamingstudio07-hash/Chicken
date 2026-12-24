package com.chickenroad.engine;

public enum Difficulty {
    EASY("Easy", 24, 22, 25),
    MEDIUM("Medium", 22, 20, 25),
    HARD("Hard", 20, 15, 25),
    HARDCORE("Hardcore", 15, 10, 25);

    private final String label;
    private final int lanes;
    private final int safeSlots;
    private final int totalSlots;

    Difficulty(String label, int lanes, int safeSlots, int totalSlots) {
        this.label = label;
        this.lanes = lanes;
        this.safeSlots = safeSlots;
        this.totalSlots = totalSlots;
    }

    public String getLabel() {
        return label;
    }

    public int getLanes() {
        return lanes;
    }

    public int getSafeSlots() {
        return safeSlots;
    }

    public int getTotalSlots() {
        return totalSlots;
    }

    public int getTrapSlots() {
        return totalSlots - safeSlots;
    }

    public static Difficulty fromString(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Difficulty is required");
        }
        return Difficulty.valueOf(value.trim().toUpperCase());
    }
}
