package com.finwise.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.dto.DebtDtos.DebtResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.DebtService;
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

@WebMvcTest(DebtController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class DebtControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired JwtService jwtService;
    @MockitoBean DebtService debtService;
    @MockitoBean UserRepository userRepository;

    private ObjectId userId;
    private String validToken;

    @BeforeEach
    void setUp() {
        userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Test");
        user.setEmail("test@finwise.ai");
        user.setPasswordHash("hashed");
        validToken = jwtService.generateToken(user);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    }

    private DebtResponse sample(ObjectId id) {
        return new DebtResponse(
                id.toHexString(), "Student Loan", "Bank",
                new BigDecimal("20000.00"), new BigDecimal("15000.00"),
                new BigDecimal("5.00"), new BigDecimal("250.00"),
                LocalDate.of(2025, 12, 31), Instant.now(), Instant.now()
        );
    }

    private String validBody() {
        return """
                {"name":"Student Loan","lender":"Bank","originalAmount":20000,
                 "balance":15000,"apr":5.0,"minimumPayment":250,
                 "dueDate":"2025-12-31"}
                """;
    }

    @Test
    void listDebts_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/debts")).andExpect(status().isUnauthorized());
    }

    @Test
    void listDebts_withValidToken_returns200() throws Exception {
        ObjectId debtId = new ObjectId();
        when(debtService.listDebts(userId)).thenReturn(List.of(sample(debtId)));

        mockMvc.perform(get("/api/v1/debts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Student Loan"))
                .andExpect(jsonPath("$[0].originalAmount").value(20000.0))
                .andExpect(jsonPath("$[0].apr").value(5.0));
    }

    @Test
    void createDebt_withValidPayload_returns201() throws Exception {
        ObjectId debtId = new ObjectId();
        when(debtService.createDebt(eq(userId), any())).thenReturn(sample(debtId));

        mockMvc.perform(post("/api/v1/debts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(debtId.toHexString()));
    }

    @Test
    void createDebt_withInvalidPayload_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/debts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","originalAmount":-1,"balance":100}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.name").exists());
    }

    @Test
    void getDebt_whenFound_returns200() throws Exception {
        ObjectId debtId = new ObjectId();
        when(debtService.getDebt(userId, debtId.toHexString())).thenReturn(sample(debtId));

        mockMvc.perform(get("/api/v1/debts/" + debtId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Student Loan"));
    }

    @Test
    void getDebt_whenNotFound_returns404() throws Exception {
        ObjectId debtId = new ObjectId();
        when(debtService.getDebt(userId, debtId.toHexString()))
                .thenThrow(new ResourceNotFoundException("Debt not found"));

        mockMvc.perform(get("/api/v1/debts/" + debtId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateDebt_withValidPayload_returns200() throws Exception {
        ObjectId debtId = new ObjectId();
        when(debtService.updateDebt(eq(userId), eq(debtId.toHexString()), any()))
                .thenReturn(sample(debtId));

        mockMvc.perform(put("/api/v1/debts/" + debtId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody()))
                .andExpect(status().isOk());
    }

    @Test
    void deleteDebt_returns204() throws Exception {
        ObjectId debtId = new ObjectId();
        doNothing().when(debtService).deleteDebt(userId, debtId.toHexString());

        mockMvc.perform(delete("/api/v1/debts/" + debtId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteDebt_whenNotFound_returns404() throws Exception {
        ObjectId debtId = new ObjectId();
        doThrow(new ResourceNotFoundException("Debt not found"))
                .when(debtService).deleteDebt(userId, debtId.toHexString());

        mockMvc.perform(delete("/api/v1/debts/" + debtId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }
}
