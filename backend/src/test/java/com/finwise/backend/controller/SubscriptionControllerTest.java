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
import com.finwise.backend.dto.SubscriptionDtos.SubscriptionResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.BillingCycle;
import com.finwise.backend.model.SubscriptionStatus;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.SubscriptionService;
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

@WebMvcTest(SubscriptionController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class SubscriptionControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired JwtService jwtService;
    @MockitoBean SubscriptionService subscriptionService;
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

    private SubscriptionResponse sample(ObjectId id) {
        return new SubscriptionResponse(
                id.toHexString(), "Netflix", "Entertainment", new BigDecimal("15.99"),
                BillingCycle.MONTHLY, LocalDate.of(2025, 12, 31), null,
                SubscriptionStatus.ACTIVE, null, null, 0.95, null, null,
                List.of(), Instant.now(), Instant.now()
        );
    }

    @Test
    void listSubscriptions_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/subscriptions")).andExpect(status().isUnauthorized());
    }

    @Test
    void listSubscriptions_withValidToken_returns200() throws Exception {
        ObjectId subId = new ObjectId();
        when(subscriptionService.listSubscriptions(userId)).thenReturn(List.of(sample(subId)));

        mockMvc.perform(get("/api/v1/subscriptions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Netflix"))
                .andExpect(jsonPath("$[0].billingCycle").value("monthly"));
    }

    @Test
    void createSubscription_withValidPayload_returns201() throws Exception {
        ObjectId subId = new ObjectId();
        when(subscriptionService.createSubscription(eq(userId), any())).thenReturn(sample(subId));

        mockMvc.perform(post("/api/v1/subscriptions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Netflix","amount":15.99,"billingCycle":"monthly"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(subId.toHexString()));
    }

    @Test
    void createSubscription_withInvalidPayload_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/subscriptions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","amount":-1}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.name").exists());
    }

    @Test
    void getSubscription_whenFound_returns200() throws Exception {
        ObjectId subId = new ObjectId();
        when(subscriptionService.getSubscription(userId, subId.toHexString()))
                .thenReturn(sample(subId));

        mockMvc.perform(get("/api/v1/subscriptions/" + subId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Netflix"));
    }

    @Test
    void getSubscription_whenNotFound_returns404() throws Exception {
        ObjectId subId = new ObjectId();
        when(subscriptionService.getSubscription(userId, subId.toHexString()))
                .thenThrow(new ResourceNotFoundException("Subscription not found"));

        mockMvc.perform(get("/api/v1/subscriptions/" + subId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateSubscription_withValidPayload_returns200() throws Exception {
        ObjectId subId = new ObjectId();
        when(subscriptionService.updateSubscription(eq(userId), eq(subId.toHexString()), any()))
                .thenReturn(sample(subId));

        mockMvc.perform(put("/api/v1/subscriptions/" + subId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Netflix","amount":15.99,"billingCycle":"monthly"}
                                """))
                .andExpect(status().isOk());
    }

    @Test
    void deleteSubscription_returns204() throws Exception {
        ObjectId subId = new ObjectId();
        doNothing().when(subscriptionService).deleteSubscription(userId, subId.toHexString());

        mockMvc.perform(delete("/api/v1/subscriptions/" + subId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteSubscription_whenNotFound_returns404() throws Exception {
        ObjectId subId = new ObjectId();
        doThrow(new ResourceNotFoundException("Subscription not found"))
                .when(subscriptionService).deleteSubscription(userId, subId.toHexString());

        mockMvc.perform(delete("/api/v1/subscriptions/" + subId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }

    @Test
    void refreshSubscriptions_returns200WithList() throws Exception {
        ObjectId subId = new ObjectId();
        when(subscriptionService.refreshSubscriptions(userId)).thenReturn(List.of(sample(subId)));

        mockMvc.perform(post("/api/v1/subscriptions/refresh")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Netflix"));
    }
}
