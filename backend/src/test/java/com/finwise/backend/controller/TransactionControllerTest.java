package com.finwise.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.dto.TransactionDtos.TransactionResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.TransactionType;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.TransactionService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(TransactionController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class TransactionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private TransactionService transactionService;

    @MockitoBean
    private UserRepository userRepository;

    private ObjectId userId;
    private String validToken;

    @BeforeEach
    void setUpAuth() {
        userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Test User");
        user.setEmail("test@finwise.ai");
        user.setPasswordHash("hashed");
        validToken = jwtService.generateToken(user);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    }

    private TransactionResponse sampleResponse(ObjectId txId) {
        return new TransactionResponse(
                txId.toHexString(),
                "Starbucks",
                new BigDecimal("4.50"),
                TransactionType.EXPENSE,
                "Coffee",
                LocalDate.of(2025, 12, 10),
                "Morning coffee",
                Instant.parse("2025-12-10T09:00:00Z"),
                Instant.parse("2025-12-10T09:00:00Z")
        );
    }

    // ── GET /api/v1/transactions ─────────────────────────────────────────────

    @Test
    void listTransactions_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/transactions"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void listTransactions_withValidToken_returns200AndList() throws Exception {
        ObjectId txId = new ObjectId();
        when(transactionService.listTransactions(userId)).thenReturn(List.of(sampleResponse(txId)));

        mockMvc.perform(get("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(txId.toHexString()))
                .andExpect(jsonPath("$[0].merchant").value("Starbucks"))
                .andExpect(jsonPath("$[0].category").value("Coffee"))
                .andExpect(jsonPath("$[0].type").value("expense"));

        verify(transactionService).listTransactions(userId);
    }

    // ── POST /api/v1/transactions ────────────────────────────────────────────

    @Test
    void createTransaction_withoutToken_returns401() throws Exception {
        mockMvc.perform(post("/api/v1/transactions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createTransaction_withValidPayload_returns201() throws Exception {
        ObjectId txId = new ObjectId();
        when(transactionService.createTransaction(eq(userId), any())).thenReturn(sampleResponse(txId));

        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(txId.toHexString()))
                .andExpect(jsonPath("$.merchant").value("Starbucks"))
                .andExpect(jsonPath("$.notes").value("Morning coffee"))
                .andExpect(jsonPath("$.userId").doesNotExist());
    }

    @Test
    void createTransaction_withInvalidPayload_returns400WithValidationErrors() throws Exception {
        String badBody = """
                {
                  "merchant": "",
                  "amount": -5.00,
                  "category": "",
                  "notes": "ok"
                }
                """;

        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors.merchant").exists())
                .andExpect(jsonPath("$.validationErrors.amount").exists())
                .andExpect(jsonPath("$.validationErrors.type").exists())
                .andExpect(jsonPath("$.validationErrors.category").exists())
                .andExpect(jsonPath("$.validationErrors.date").exists());
    }

    @Test
    void createTransaction_withMalformedJson_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/transactions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{bad json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed JSON request"));
    }

    // ── GET /api/v1/transactions/{id} ────────────────────────────────────────

    @Test
    void getTransaction_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/" + new ObjectId().toHexString()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getTransaction_whenFound_returns200() throws Exception {
        ObjectId txId = new ObjectId();
        when(transactionService.getTransaction(userId, txId.toHexString()))
                .thenReturn(sampleResponse(txId));

        mockMvc.perform(get("/api/v1/transactions/" + txId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(txId.toHexString()))
                .andExpect(jsonPath("$.category").value("Coffee"));
    }

    @Test
    void getTransaction_whenNotFound_returns404() throws Exception {
        ObjectId txId = new ObjectId();
        when(transactionService.getTransaction(userId, txId.toHexString()))
                .thenThrow(new ResourceNotFoundException("Transaction not found"));

        mockMvc.perform(get("/api/v1/transactions/" + txId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.message").value("Transaction not found"));
    }

    // ── PUT /api/v1/transactions/{id} ────────────────────────────────────────

    @Test
    void updateTransaction_withoutToken_returns401() throws Exception {
        mockMvc.perform(put("/api/v1/transactions/" + new ObjectId().toHexString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdateBody()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void updateTransaction_withValidPayload_returns200() throws Exception {
        ObjectId txId = new ObjectId();
        when(transactionService.updateTransaction(eq(userId), eq(txId.toHexString()), any()))
                .thenReturn(sampleResponse(txId));

        mockMvc.perform(put("/api/v1/transactions/" + txId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdateBody()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(txId.toHexString()));
    }

    @Test
    void updateTransaction_withInvalidPayload_returns400() throws Exception {
        String badBody = """
                {
                  "merchant": "",
                  "amount": 0,
                  "type": "expense",
                  "category": "Food",
                  "date": "2025-12-01"
                }
                """;

        mockMvc.perform(put("/api/v1/transactions/" + new ObjectId().toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.merchant").exists())
                .andExpect(jsonPath("$.validationErrors.amount").exists());
    }

    @Test
    void updateTransaction_whenNotFound_returns404() throws Exception {
        ObjectId txId = new ObjectId();
        when(transactionService.updateTransaction(eq(userId), eq(txId.toHexString()), any()))
                .thenThrow(new ResourceNotFoundException("Transaction not found"));

        mockMvc.perform(put("/api/v1/transactions/" + txId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdateBody()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    // ── DELETE /api/v1/transactions/{id} ─────────────────────────────────────

    @Test
    void deleteTransaction_withoutToken_returns401() throws Exception {
        mockMvc.perform(delete("/api/v1/transactions/" + new ObjectId().toHexString()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deleteTransaction_returns204() throws Exception {
        ObjectId txId = new ObjectId();
        doNothing().when(transactionService).deleteTransaction(userId, txId.toHexString());

        mockMvc.perform(delete("/api/v1/transactions/" + txId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteTransaction_whenNotFound_returns404() throws Exception {
        ObjectId txId = new ObjectId();
        doThrow(new ResourceNotFoundException("Transaction not found"))
                .when(transactionService).deleteTransaction(userId, txId.toHexString());

        mockMvc.perform(delete("/api/v1/transactions/" + txId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    // ── Shared request bodies ────────────────────────────────────────────────

    private String validCreateBody() {
        return """
                {
                  "merchant": "Starbucks",
                  "amount": 4.50,
                  "type": "expense",
                  "category": "Coffee",
                  "date": "2025-12-10",
                  "notes": "Morning coffee"
                }
                """;
    }

    private String validUpdateBody() {
        return """
                {
                  "merchant": "Starbucks",
                  "amount": 4.50,
                  "type": "expense",
                  "category": "Coffee",
                  "date": "2025-12-10",
                  "notes": "Morning coffee"
                }
                """;
    }
}
