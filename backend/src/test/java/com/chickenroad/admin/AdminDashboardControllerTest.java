package com.chickenroad.admin;

import com.chickenroad.api.ApiModels.RoundActionResponse;
import com.chickenroad.api.ApiModels.StartRoundRequest;
import com.chickenroad.config.ChickenRoadProperties;
import com.chickenroad.service.ChickenRoadService;
import com.chickenroad.wallet.InMemoryWalletAdapter;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AdminDashboardControllerTest {

    private static final String ADMIN_KEY = "test-secret-key";

    private MockMvc buildMvc(ChickenRoadService service, InMemoryWalletAdapter wallet, ChickenRoadProperties props) {
        AdminDashboardController controller = new AdminDashboardController(service, props, ADMIN_KEY);
        controller.setDemoWallet(wallet);
        return MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void rejectsMissingOrInvalidAdminKey() throws Exception {
        ChickenRoadProperties props = new ChickenRoadProperties();
        InMemoryWalletAdapter wallet = new InMemoryWalletAdapter(props);
        ChickenRoadService service = new ChickenRoadService(props, wallet);
        MockMvc mvc = buildMvc(service, wallet, props);

        mvc.perform(get("/api/admin/overview"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));

        mvc.perform(get("/api/admin/health").header("X-Admin-Key", "wrong"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void computesProfitLossRoundsPlayersAndExportsCsv() throws Exception {
        ChickenRoadProperties props = new ChickenRoadProperties();
        InMemoryWalletAdapter wallet = new InMemoryWalletAdapter(props);
        ChickenRoadService service = new ChickenRoadService(props, wallet);
        MockMvc mvc = buildMvc(service, wallet, props);

        // Player 1 busts immediately via carCollision = true -> house wins ₹100.00
        RoundActionResponse r1 = service.startRound("p-alpha", new StartRoundRequest(new BigDecimal("100"), "EASY"));
        service.step("p-alpha", new com.chickenroad.api.ApiModels.RoundIdRequest(r1.round().roundId(), true));

        // Player 2 has an active round
        service.startRound("p-beta", new StartRoundRequest(new BigDecimal("250"), "MEDIUM"));

        mvc.perform(get("/api/admin/overview").header("X-Admin-Key", ADMIN_KEY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kpis.totalRounds").value(1))
                .andExpect(jsonPath("$.kpis.activeRounds").value(1))
                .andExpect(jsonPath("$.kpis.bustedCount").value(1))
                .andExpect(jsonPath("$.kpis.totalBets").value(100.0))
                .andExpect(jsonPath("$.kpis.totalPayouts").value(0.0))
                .andExpect(jsonPath("$.kpis.houseProfit").value(100.0))
                .andExpect(jsonPath("$.kpis.liveAtRisk").value(250.0))
                .andExpect(jsonPath("$.dailySeries", hasSize(1)))
                .andExpect(jsonPath("$.difficultyBreakdown", hasSize(4)));

        mvc.perform(get("/api/admin/rounds").header("X-Admin-Key", ADMIN_KEY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].playerId").value("p-alpha"))
                .andExpect(jsonPath("$.items[0].houseProfit").value(100.0));

        mvc.perform(get("/api/admin/players").header("X-Admin-Key", ADMIN_KEY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mvc.perform(get("/api/admin/active-rounds").header("X-Admin-Key", ADMIN_KEY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(1))
                .andExpect(jsonPath("$.items[0].playerId").value("p-beta"));

        mvc.perform(get("/api/admin/rounds/export.csv").header("X-Admin-Key", ADMIN_KEY))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(containsString("roundId,finishedAt,playerId")))
                .andExpect(content().string(containsString("p-alpha")));
    }

    @Test
    void validatesAndUpdatesLiveSettings() throws Exception {
        ChickenRoadProperties props = new ChickenRoadProperties();
        InMemoryWalletAdapter wallet = new InMemoryWalletAdapter(props);
        ChickenRoadService service = new ChickenRoadService(props, wallet);
        MockMvc mvc = buildMvc(service, wallet, props);

        mvc.perform(patch("/api/admin/settings")
                        .header("X-Admin-Key", ADMIN_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rtp\":0.15}"))
                .andExpect(status().isBadRequest());

        mvc.perform(patch("/api/admin/settings")
                        .header("X-Admin-Key", ADMIN_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rtp\":0.96,\"minBet\":20,\"maxBet\":5000,\"maxWin\":500000,"
                                + "\"difficultyRtps\":{\"EASY\":0.98,\"MEDIUM\":0.96,\"HARD\":0.94,\"HARDCORE\":0.92}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rtpPct").value(96.0))
                .andExpect(jsonPath("$.houseEdgePct").value(4.0))
                .andExpect(jsonPath("$.difficultyRtpPcts.EASY").value(98.0))
                .andExpect(jsonPath("$.difficultyRtpPcts.MEDIUM").value(96.0))
                .andExpect(jsonPath("$.difficultyRtpPcts.HARD").value(94.0))
                .andExpect(jsonPath("$.difficultyRtpPcts.HARDCORE").value(92.0))
                .andExpect(jsonPath("$.difficultyHouseEdges.HARDCORE").value(8.0))
                .andExpect(jsonPath("$.minBet").value(20.0))
                .andExpect(jsonPath("$.maxBet").value(5000.0));

        // Invalid per-difficulty RTP rejected
        mvc.perform(patch("/api/admin/settings")
                        .header("X-Admin-Key", ADMIN_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"difficultyRtps\":{\"HARDCORE\":0.10}}"))
                .andExpect(status().isBadRequest());
    }
}
