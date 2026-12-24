package com.chickenroad.operator;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class OperatorProtocolTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void hmacSignatureVerifiesAndRejectsTamperingOrExpiredTimestamp() {
        String secret = OperatorRegistry.generateSecret();
        String body = "{\"playerId\":\"u-1\",\"displayName\":\"Ravi\"}";
        Instant now = Instant.now();
        String ts = RequestSignature.timestamp(now);
        String sig = RequestSignature.sign(secret, ts, body);

        assertThat(RequestSignature.verify(secret, ts, body, sig, now)).isTrue();
        assertThat(RequestSignature.verify(secret, ts, body + " ", sig, now)).isFalse();
        assertThat(RequestSignature.verify(secret, RequestSignature.timestamp(now.minusSeconds(600)), body, sig, now)).isFalse();
        assertThat(RequestSignature.verify("wrong-secret", ts, body, sig, now)).isFalse();
    }

    @Test
    void launchEndpointEnforcesSignatureAndProducesOpaquePlayerId() throws Exception {
        OperatorRegistry registry = new OperatorRegistry();
        OperatorRecord op = registry.create("acme", "Acme Games", "http://127.0.0.1:9999/wallet", "http://127.0.0.1:9999/cashier");
        SessionTokenService tokens = new SessionTokenService(mapper, "test-session-secret-123456");
        OperatorWalletClient client = new OperatorWalletClient(registry, mapper, 2000);
        OperatorLaunchService launches = new OperatorLaunchService(registry, tokens, client, "http://localhost:5174", 120, 12);
        OperatorController controller = new OperatorController(registry, launches, mapper);

        MockMvc mvc = MockMvcBuilders.standaloneSetup(controller).build();
        String body = "{\"playerId\":\"user-12345\",\"displayName\":\"Ravi\"}";

        // Reject unsigned request
        mvc.perform(post("/api/operator/launch")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnauthorized());

        // Accept validly signed request
        String ts = RequestSignature.timestamp(Instant.now());
        String sig = RequestSignature.sign(op.getSecret(), ts, body);
        mvc.perform(post("/api/operator/launch")
                        .header(RequestSignature.OPERATOR_HEADER, "acme")
                        .header(RequestSignature.TIMESTAMP_HEADER, ts)
                        .header(RequestSignature.SIGNATURE_HEADER, sig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.launchUrl").exists())
                .andExpect(jsonPath("$.expiresInSeconds").value(120));

        // Opaque internal player id never equals external id
        var ref = registry.resolveOrCreatePlayer("acme", "user-12345", "Ravi");
        assertThat(ref.playerId()).startsWith("P_").isNotEqualTo("user-12345");
    }

    @Test
    void mockOperatorWalletEnforcesIdempotencyAndRollbackTombstone() throws Exception {
        OperatorRegistry registry = new OperatorRegistry();
        SessionTokenService tokens = new SessionTokenService(mapper, "test-session-secret-123456");
        OperatorWalletClient client = new OperatorWalletClient(registry, mapper, 2000);
        OperatorLaunchService launches = new OperatorLaunchService(registry, tokens, client, "http://localhost:5174", 120, 12);
        MockOperatorController mock = new MockOperatorController(registry, launches, client, mapper, "http://127.0.0.1:8082");
        mock.register();
        String secret = registry.find("mock").orElseThrow().getSecret();

        MockMvc mvc = MockMvcBuilders.standaloneSetup(mock).build();

        // 1. Debit 100.00 -> 9900.00
        String debitBody = "{\"transactionId\":\"BET_1\",\"playerId\":\"ravi\",\"amount\":\"100.00\",\"currency\":\"INR\",\"type\":\"GAME_ENTRY_STAKE\"}";
        String ts1 = RequestSignature.timestamp(Instant.now());
        mvc.perform(post("/mock-operator/wallet/debit")
                        .header(RequestSignature.OPERATOR_HEADER, "mock")
                        .header(RequestSignature.TIMESTAMP_HEADER, ts1)
                        .header(RequestSignature.SIGNATURE_HEADER, RequestSignature.sign(secret, ts1, debitBody))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(debitBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.balance").value("9900.00"));

        // 2. Duplicate debit with same transactionId -> idempotent OK, balance unchanged!
        mvc.perform(post("/mock-operator/wallet/debit")
                        .header(RequestSignature.OPERATOR_HEADER, "mock")
                        .header(RequestSignature.TIMESTAMP_HEADER, ts1)
                        .header(RequestSignature.SIGNATURE_HEADER, RequestSignature.sign(secret, ts1, debitBody))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(debitBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.balance").value("9900.00"));

        // 3. Credit 250.00 -> 10150.00
        String creditBody = "{\"transactionId\":\"WIN_1\",\"playerId\":\"ravi\",\"amount\":\"250.00\",\"currency\":\"INR\",\"type\":\"GAME_WIN\"}";
        String ts2 = RequestSignature.timestamp(Instant.now());
        mvc.perform(post("/mock-operator/wallet/credit")
                        .header(RequestSignature.OPERATOR_HEADER, "mock")
                        .header(RequestSignature.TIMESTAMP_HEADER, ts2)
                        .header(RequestSignature.SIGNATURE_HEADER, RequestSignature.sign(secret, ts2, creditBody))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(creditBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.balance").value("10150.00"));

        // 4. Rollback unknown id BET_UNKNOWN -> OK tombstone, later debit with BET_UNKNOWN MUST be REJECTED
        String rbBody = "{\"transactionId\":\"BET_UNKNOWN\",\"playerId\":\"ravi\",\"amount\":\"50.00\",\"currency\":\"INR\",\"type\":\"ROLLBACK\"}";
        String lateDebit = "{\"transactionId\":\"BET_UNKNOWN\",\"playerId\":\"ravi\",\"amount\":\"50.00\",\"currency\":\"INR\",\"type\":\"GAME_ENTRY_STAKE\"}";
        String ts3 = RequestSignature.timestamp(Instant.now());
        mvc.perform(post("/mock-operator/wallet/rollback")
                        .header(RequestSignature.OPERATOR_HEADER, "mock")
                        .header(RequestSignature.TIMESTAMP_HEADER, ts3)
                        .header(RequestSignature.SIGNATURE_HEADER, RequestSignature.sign(secret, ts3, rbBody))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rbBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.balance").value("10150.00"));

        mvc.perform(post("/mock-operator/wallet/debit")
                        .header(RequestSignature.OPERATOR_HEADER, "mock")
                        .header(RequestSignature.TIMESTAMP_HEADER, ts3)
                        .header(RequestSignature.SIGNATURE_HEADER, RequestSignature.sign(secret, ts3, lateDebit))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(lateDebit))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
    }
}
