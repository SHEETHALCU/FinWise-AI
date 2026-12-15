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
import com.finwise.backend.dto.FinancialGoalDtos.GoalResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.FinancialGoalService;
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

@WebMvcTest(FinancialGoalController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class FinancialGoalControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired JwtService jwtService;
    @MockitoBean FinancialGoalService goalService;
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

    private GoalResponse sample(ObjectId id) {
        return new GoalResponse(
                id.toHexString(), "Emergency Fund",
                new BigDecimal("10000.00"), new BigDecimal("3000.00"),
                new BigDecimal("500.00"), LocalDate.of(2026, 6, 30),
                Instant.now(), Instant.now()
        );
    }

    private String validBody() {
        return """
                {"name":"Emergency Fund","targetAmount":10000,
                 "currentAmount":3000,"monthlyContribution":500,
                 "targetDate":"2026-06-30"}
                """;
    }

    @Test
    void listGoals_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/goals")).andExpect(status().isUnauthorized());
    }

    @Test
    void listGoals_withValidToken_returns200() throws Exception {
        ObjectId goalId = new ObjectId();
        when(goalService.listGoals(userId)).thenReturn(List.of(sample(goalId)));

        mockMvc.perform(get("/api/v1/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Emergency Fund"))
                .andExpect(jsonPath("$[0].targetDate").value("2026-06-30"));
    }

    @Test
    void createGoal_withValidPayload_returns201() throws Exception {
        ObjectId goalId = new ObjectId();
        when(goalService.createGoal(eq(userId), any())).thenReturn(sample(goalId));

        mockMvc.perform(post("/api/v1/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(goalId.toHexString()));
    }

    @Test
    void createGoal_withInvalidPayload_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/goals")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","targetAmount":-1}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.name").exists());
    }

    @Test
    void getGoal_whenFound_returns200() throws Exception {
        ObjectId goalId = new ObjectId();
        when(goalService.getGoal(userId, goalId.toHexString())).thenReturn(sample(goalId));

        mockMvc.perform(get("/api/v1/goals/" + goalId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Emergency Fund"));
    }

    @Test
    void getGoal_whenNotFound_returns404() throws Exception {
        ObjectId goalId = new ObjectId();
        when(goalService.getGoal(userId, goalId.toHexString()))
                .thenThrow(new ResourceNotFoundException("Financial goal not found"));

        mockMvc.perform(get("/api/v1/goals/" + goalId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateGoal_withValidPayload_returns200() throws Exception {
        ObjectId goalId = new ObjectId();
        when(goalService.updateGoal(eq(userId), eq(goalId.toHexString()), any()))
                .thenReturn(sample(goalId));

        mockMvc.perform(put("/api/v1/goals/" + goalId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody()))
                .andExpect(status().isOk());
    }

    @Test
    void deleteGoal_returns204() throws Exception {
        ObjectId goalId = new ObjectId();
        doNothing().when(goalService).deleteGoal(userId, goalId.toHexString());

        mockMvc.perform(delete("/api/v1/goals/" + goalId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteGoal_whenNotFound_returns404() throws Exception {
        ObjectId goalId = new ObjectId();
        doThrow(new ResourceNotFoundException("Financial goal not found"))
                .when(goalService).deleteGoal(userId, goalId.toHexString());

        mockMvc.perform(delete("/api/v1/goals/" + goalId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }
}
