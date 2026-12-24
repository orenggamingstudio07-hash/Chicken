package com.chickenroad.engine;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

/**
 * Provably fair RNG based on SHA-256 server seed commitment and HMAC-SHA256 lane derivation.
 *
 * For each laneIndex in [0, difficulty.lanes - 1]:
 *   digest = HMAC-SHA256(serverSeed, clientSeed + ":" + nonce + ":" + laneIndex)
 *   roll   = unbiased integer in [0, totalSlots) via rejection sampling on unsigned 32-bit chunks
 *   isTrap = roll < trapSlots
 *
 * Anyone holding (serverSeed, clientSeed, nonce, difficulty) can independently reproduce every lane.
 */
public final class ProvablyFairRng {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final HexFormat HEX = HexFormat.of();
    private static final long UINT32_RANGE = 1L << 32;

    private ProvablyFairRng() {}

    public static String generateServerSeed() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return HEX.formatHex(bytes);
    }

    public static String generateDefaultClientSeed() {
        byte[] bytes = new byte[12];
        SECURE_RANDOM.nextBytes(bytes);
        return HEX.formatHex(bytes);
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HEX.formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public static byte[] hmacSha256(String key, String message) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return mac.doFinal(message.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", e);
        }
    }

    /**
     * Generates the full boolean trap array for a round (true = fire trap, false = safe).
     */
    public static List<Boolean> generateTrapMap(
            String serverSeed,
            String clientSeed,
            long nonce,
            Difficulty difficulty
    ) {
        List<Boolean> traps = new ArrayList<>(difficulty.getLanes());
        int totalSlots = difficulty.getTotalSlots();
        int trapSlots = difficulty.getTrapSlots();

        for (int lane = 0; lane < difficulty.getLanes(); lane++) {
            int roll = rollLane(serverSeed, clientSeed, nonce, lane, totalSlots);
            traps.add(roll < trapSlots);
        }
        return List.copyOf(traps);
    }

    static int rollLane(String serverSeed, String clientSeed, long nonce, int laneIndex, int bound) {
        long limit = (UINT32_RANGE / bound) * bound;
        int counter = 0;

        while (true) {
            String message = counter == 0
                    ? clientSeed + ":" + nonce + ":" + laneIndex
                    : clientSeed + ":" + nonce + ":" + laneIndex + ":" + counter;
            byte[] digest = hmacSha256(serverSeed, message);

            for (int offset = 0; offset <= digest.length - 4; offset += 4) {
                long value = ((digest[offset] & 0xFFL) << 24)
                        | ((digest[offset + 1] & 0xFFL) << 16)
                        | ((digest[offset + 2] & 0xFFL) << 8)
                        | (digest[offset + 3] & 0xFFL);
                if (value < limit) {
                    return (int) (value % bound);
                }
            }
            counter++;
        }
    }
}
