package com.chickenroad.operator;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class OperationsProtocolTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void retriesOnErr0020WithSameTranidAndParsesBalance() {
        AtomicInteger calls = new AtomicInteger(0);
        List<String> tranids = new java.util.ArrayList<>();

        OperationsWalletClient client = new OperationsWalletClient(
                "https://ops.test", "secret-internal-key", "99", 2000, mapper
        ) {
            @Override
            protected TransportResponse postJson(String path, String payload) {
                int n = calls.incrementAndGet();
                try {
                    tranids.add(mapper.readTree(payload).path("tranid").asText());
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
                if (n == 1) {
                    return new TransportResponse(200, "{\"status\":false,\"message\":\"ERR-0020: busy\"}");
                }
                return new TransportResponse(200, "{\"status\":true,\"message\":1234.5}");
            }
        };
        client.setRetryDelayBaseMs(0);

        var reply = client.creditTransfer(new OperationsWalletClient.TransferRequest(
                "tok-1", "ACME", "u-1", "77",
                new BigDecimal("50.00"), BigDecimal.ZERO,
                OperationsWalletClient.GAME_TYPE_SPIN, "BET_R1",
                OperationsWalletClient.TTYPE_PLAY, "R1"
        ));

        assertThat(reply.ok()).isTrue();
        assertThat(reply.balance()).isEqualByComparingTo("1234.50");
        assertThat(calls.get()).isEqualTo(2);
        assertThat(tranids).containsExactly("BET_R1", "BET_R1");
    }

    @Test
    void sessionEndpointExchangesOperationsLaunchVia2051Balance() throws Exception {
        OperationsWalletClient fakeOps = new OperationsWalletClient(
                "https://ops.test", "secret-internal-key", "", 2000, mapper
        ) {
            @Override
            protected TransportResponse postJson(String path, String payload) {
                assertThat(path).isEqualTo(BALANCE_PATH);
                return new TransportResponse(200, "{\"status\":true,\"balance\":\"5432.10\"}");
            }
        };

        OperatorRegistry registry = new OperatorRegistry();
        SessionTokenService tokens = new SessionTokenService(mapper, "test-session-secret-123456");
        OperatorWalletClient direct = new OperatorWalletClient(registry, mapper, 2000);
        ProviderSessionStore store = new ProviderSessionStore();
        OperatorLaunchService launches = new OperatorLaunchService(registry, tokens, direct, "http://localhost:5174", 120, 12);
        launches.setOperationsClient(fakeOps);
        launches.setSessionStore(store);

        MockMvc mvc = MockMvcBuilders.standaloneSetup(new OperatorController(registry, launches, mapper)).build();

        mvc.perform(post("/api/operator/session")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "token": "ops-tok-abc",
                                  "partner_code": "dpboss",
                                  "gid": "101",
                                  "username": "Ravi",
                                  "user_id": "42",
                                  "close_url": "https://lobby.example.com"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.balance").value(5432.10))
                .andExpect(jsonPath("$.partnerCode").value("DPBOSS"))
                .andExpect(jsonPath("$.closeUrl").value("https://lobby.example.com"));
    }

    @Test
    void err0011MarksSessionInvalid() {
        OperationsWalletClient fakeOps = new OperationsWalletClient(
                "https://ops.test", "secret-internal-key", "", 2000, mapper
        ) {
            @Override
            protected TransportResponse postJson(String path, String payload) {
                return new TransportResponse(200, "{\"status\":false,\"errorCode\":\"ERR-0011\",\"message\":\"Invalid token\"}");
            }
        };

        var reply = fakeOps.getBalance("expired-tok", "DPBOSS");
        assertThat(reply.ok()).isFalse();
        assertThat(reply.sessionInvalid()).isTrue();
        assertThat(reply.errorCode()).isEqualTo("ERR-0011");
    }
}
