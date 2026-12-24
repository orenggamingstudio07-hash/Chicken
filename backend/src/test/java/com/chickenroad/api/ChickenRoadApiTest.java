package com.chickenroad.api;

import com.chickenroad.config.ChickenRoadProperties;
import com.chickenroad.engine.ProvablyFairRng;
import com.chickenroad.engine.RoundStatus;
import com.chickenroad.service.ChickenRoadService;
import com.chickenroad.wallet.InMemoryWalletAdapter;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ChickenRoadApiTest {

    @Test
    void fullRoundFlowMasksTrapsAndVerifiesFairnessAfterSeedRotation() throws Exception {
        ChickenRoadProperties props = new ChickenRoadProperties();
        InMemoryWalletAdapter wallet = new InMemoryWalletAdapter(props);
        ChickenRoadService service = new ChickenRoadService(props, wallet);
        ChickenRoadController controller = new ChickenRoadController(service);

        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();

        String playerId = "integration-test-player";

        mockMvc.perform(get("/api/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rtp").value(0.98))
                .andExpect(jsonPath("$.difficulties.length()").value(4));

        // Start a round via HTTP
        mockMvc.perform(post("/api/round/start")
                        .header("X-Player-Id", playerId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"betAmount\": 100.00, \"difficulty\": \"EASY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.balance").value(9900.00))
                .andExpect(jsonPath("$.round.status").value("IN_PROGRESS"));

        // Zero-knowledge assertion: trapMap MUST be hidden while round is active
        var activeState = service.getState(playerId);
        assertThat(activeState.activeRound()).isNotNull();
        assertThat(activeState.activeRound().trapMap()).isNull();
        assertThat(activeState.activeRound().revealedServerSeed()).isNull();

        String roundId = activeState.activeRound().roundId();
        String hashBefore = activeState.activeRound().serverSeedHash();
        String clientSeed = activeState.activeRound().clientSeed();
        long nonce = activeState.activeRound().nonce();

        // Take a step -> either survives (still masked) or busts (trapMap revealed)
        var stepRes = service.step(playerId, new ApiModels.RoundIdRequest(roundId));
        if (stepRes.round().status() == RoundStatus.IN_PROGRESS) {
            assertThat(stepRes.round().trapMap()).isNull();

            var cashOutRes = service.cashOut(playerId, new ApiModels.RoundIdRequest(roundId));
            assertThat(cashOutRes.round().status()).isEqualTo(RoundStatus.CASHED_OUT);
            assertThat(cashOutRes.round().trapMap()).hasSize(24);
            assertThat(cashOutRes.balance()).isGreaterThan(activeState.balance());
        } else {
            assertThat(stepRes.round().status()).isEqualTo(RoundStatus.BUSTED);
            assertThat(stepRes.round().trapMap()).hasSize(24);
        }

        // Rotate seed -> reveals previous serverSeed matching committed hash
        var rotated = service.rotateServerSeed(playerId);
        String revealedSeed = rotated.fairness().previousServerSeed();
        assertThat(revealedSeed).hasSize(64);
        assertThat(ProvablyFairRng.sha256Hex(revealedSeed)).isEqualTo(hashBefore);

        // Verify independently via /api/fairness/verify
        mockMvc.perform(post("/api/fairness/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "serverSeed": "%s",
                                  "clientSeed": "%s",
                                  "nonce": %d,
                                  "difficulty": "EASY"
                                }
                                """.formatted(revealedSeed, clientSeed, nonce)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serverSeedHash").value(hashBefore))
                .andExpect(jsonPath("$.trapMap.length()").value(24));
    }
}
