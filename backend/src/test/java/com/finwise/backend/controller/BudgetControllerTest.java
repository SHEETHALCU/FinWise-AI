package com.finwise.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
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
import com.finwise.backend.dto.BudgetDtos.BudgetResponse;
import com.finwise.backend.exception.ConflictException;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.BudgetService;
import java.math.BigDecimal;
import java.time.Instant;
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

@WebMvcTest(BudgetController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class BudgetControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private BudgetService budgetService;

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

    private BudgetResponse sampleResponse(ObjectId budgetId) {
        return new BudgetResponse(
                budgetId.toHexString(),
                "Groceries",
                new BigDecimal("500.00"),
                new BigDecimal("120.00"),
                "2025-12",
                "December 2025",
                Instant.parse("2025-12-01T00:00:00Z"),
                Instant.parse("2025-12-01T00:00:00Z")
        );
    }

    // ── GET /api/v1/budgets ──────────────────────────────────────────────────

    @Test
    void listBudgets_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/budgets"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void listBudgets_withValidToken_returns200AndList() throws Exception {
        ObjectId budgetId = new ObjectId();
        when(budgetService.listBudgets(eq(userId), isNull(), isNull()))
                .thenReturn(List.of(sampleResponse(budgetId)));

        mockMvc.perform(get("/api/v1/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(budgetId.toHexString()))
                .andExpect(jsonPath("$[0].category").value("Groceries"))
                .andExpect(jsonPath("$[0].limit").value(500.00))
                .andExpect(jsonPath("$[0].spent").value(120.00));

        verify(budgetService).listBudgets(userId, null, null);
    }

    @Test
    void listBudgets_withPeriodKeyParam_passesParamToService() throws Exception {
        when(budgetService.listBudgets(eq(userId), eq("2025-12"), isNull()))
                .thenReturn(List.of());

        mockMvc.perform(get("/api/v1/budgets")
                        .param("periodKey", "2025-12")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk());

        verify(budgetService).listBudgets(userId, "2025-12", null);
    }

    @Test
    void listBudgets_withPeriodParam_passesParamToService() throws Exception {
        when(budgetService.listBudgets(eq(userId), isNull(), eq("December 2025")))
                .thenReturn(List.of());

        mockMvc.perform(get("/api/v1/budgets")
                        .param("period", "December 2025")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk());

        verify(budgetService).listBudgets(userId, null, "December 2025");
    }

    // ── POST /api/v1/budgets ─────────────────────────────────────────────────

    @Test
    void createBudget_withoutToken_returns401() throws Exception {
        mockMvc.perform(post("/api/v1/budgets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createBudget_withValidPayload_returns201() throws Exception {
        ObjectId budgetId = new ObjectId();
        when(budgetService.createBudget(eq(userId), any())).thenReturn(sampleResponse(budgetId));

        mockMvc.perform(post("/api/v1/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(budgetId.toHexString()))
                .andExpect(jsonPath("$.category").value("Groceries"))
                .andExpect(jsonPath("$.userId").doesNotExist());
    }

    @Test
    void createBudget_withInvalidPayload_returns400WithValidationErrors() throws Exception {
        String badBody = """
                {
                  "category": "",
                  "limit": 0.00
                }
                """;

        mockMvc.perform(post("/api/v1/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors.category").exists())
                .andExpect(jsonPath("$.validationErrors.limit").exists());
    }

    @Test
    void createBudget_whenDuplicateBudget_returns409() throws Exception {
        when(budgetService.createBudget(eq(userId), any()))
                .thenThrow(new ConflictException("Budget already exists for category 'Groceries' and period 2025-12"));

        mockMvc.perform(post("/api/v1/budgets")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value("Budget already exists for category 'Groceries' and period 2025-12"));
    }

    // ── GET /api/v1/budgets/{id} ─────────────────────────────────────────────

    @Test
    void getBudget_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/budgets/" + new ObjectId().toHexString()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getBudget_whenFound_returns200() throws Exception {
        ObjectId budgetId = new ObjectId();
        when(budgetService.getBudget(userId, budgetId.toHexString()))
                .thenReturn(sampleResponse(budgetId));

        mockMvc.perform(get("/api/v1/budgets/" + budgetId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(budgetId.toHexString()))
                .andExpect(jsonPath("$.periodKey").value("2025-12"));
    }

    @Test
    void getBudget_whenNotFound_returns404() throws Exception {
        ObjectId budgetId = new ObjectId();
        when(budgetService.getBudget(userId, budgetId.toHexString()))
                .thenThrow(new ResourceNotFoundException("Budget not found"));

        mockMvc.perform(get("/api/v1/budgets/" + budgetId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.message").value("Budget not found"));
    }

    // ── PUT /api/v1/budgets/{id} ─────────────────────────────────────────────

    @Test
    void updateBudget_withoutToken_returns401() throws Exception {
        mockMvc.perform(put("/api/v1/budgets/" + new ObjectId().toHexString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdateBody()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void updateBudget_withValidPayload_returns200() throws Exception {
        ObjectId budgetId = new ObjectId();
        when(budgetService.updateBudget(eq(userId), eq(budgetId.toHexString()), any()))
                .thenReturn(sampleResponse(budgetId));

        mockMvc.perform(put("/api/v1/budgets/" + budgetId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdateBody()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(budgetId.toHexString()));
    }

    @Test
    void updateBudget_whenNotFound_returns404() throws Exception {
        ObjectId budgetId = new ObjectId();
        when(budgetService.updateBudget(eq(userId), eq(budgetId.toHexString()), any()))
                .thenThrow(new ResourceNotFoundException("Budget not found"));

        mockMvc.perform(put("/api/v1/budgets/" + budgetId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validUpdateBody()))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateBudget_withInvalidPayload_returns400() throws Exception {
        String badBody = """
                {
                  "category": "",
                  "limit": -1.00
                }
                """;

        mockMvc.perform(put("/api/v1/budgets/" + new ObjectId().toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.category").exists())
                .andExpect(jsonPath("$.validationErrors.limit").exists());
    }

    // ── DELETE /api/v1/budgets/{id} ──────────────────────────────────────────

    @Test
    void deleteBudget_withoutToken_returns401() throws Exception {
        mockMvc.perform(delete("/api/v1/budgets/" + new ObjectId().toHexString()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deleteBudget_returns204() throws Exception {
        ObjectId budgetId = new ObjectId();
        doNothing().when(budgetService).deleteBudget(userId, budgetId.toHexString());

        mockMvc.perform(delete("/api/v1/budgets/" + budgetId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteBudget_whenNotFound_returns404() throws Exception {
        ObjectId budgetId = new ObjectId();
        doThrow(new ResourceNotFoundException("Budget not found"))
                .when(budgetService).deleteBudget(userId, budgetId.toHexString());

        mockMvc.perform(delete("/api/v1/budgets/" + budgetId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    // ── Shared request bodies ────────────────────────────────────────────────

    private String validCreateBody() {
        return """
                {
                  "category": "Groceries",
                  "limit": 500.00,
                  "periodKey": "2025-12"
                }
                """;
    }

    private String validUpdateBody() {
        return """
                {
                  "category": "Groceries",
                  "limit": 500.00,
                  "periodKey": "2025-12"
                }
                """;
    }
}
