package com.finwise.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.model.UserPreferences;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.UserService;
import java.math.BigDecimal;
import java.time.Instant;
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

@WebMvcTest(UserController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private UserRepository userRepository;

    private ObjectId userId;
    private String validToken;

    @BeforeEach
    void setUp() {
        userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Test User");
        user.setEmail("test@finwise.ai");
        user.setPasswordHash("hashed");
        validToken = jwtService.generateToken(user);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    }

    private UserProfileResponse sampleProfile() {
        return new UserProfileResponse(
                userId.toHexString(),
                "Test User",
                "test@finwise.ai",
                new BigDecimal("5000.00"),
                "user",
                "Personal Plan",
                "Personal Plan",
                new UserPreferences(),
                Instant.parse("2025-12-01T00:00:00Z")
        );
    }

    // ── GET /api/v1/users/me ──────────────────────────────────────────────────

    @Test
    void getProfile_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/users/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getProfile_withValidToken_returns200() throws Exception {
        when(userService.getProfile(userId)).thenReturn(sampleProfile());

        mockMvc.perform(get("/api/v1/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId.toHexString()))
                .andExpect(jsonPath("$.email").value("test@finwise.ai"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        verify(userService).getProfile(userId);
    }

    // ── PUT /api/v1/users/me ──────────────────────────────────────────────────

    @Test
    void updateProfile_withoutToken_returns401() throws Exception {
        mockMvc.perform(put("/api/v1/users/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Updated","monthlyIncomeTarget":6000}
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void updateProfile_withValidPayload_returns200() throws Exception {
        when(userService.updateProfile(eq(userId), any())).thenReturn(sampleProfile());

        mockMvc.perform(put("/api/v1/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Updated Name","monthlyIncomeTarget":6000}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId.toHexString()));
    }

    @Test
    void updateProfile_withBlankName_returns400() throws Exception {
        mockMvc.perform(put("/api/v1/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","monthlyIncomeTarget":6000}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.name").exists());
    }

    // ── PATCH /api/v1/users/me/preferences ───────────────────────────────────

    @Test
    void updatePreferences_withoutToken_returns401() throws Exception {
        mockMvc.perform(patch("/api/v1/users/me/preferences")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"currency":"EUR"}
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void updatePreferences_withValidPayload_returns200() throws Exception {
        UserPreferences updated = new UserPreferences();
        updated.setCurrency("EUR");
        when(userService.updatePreferences(eq(userId), any())).thenReturn(updated);

        mockMvc.perform(patch("/api/v1/users/me/preferences")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"currency":"EUR"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currency").value("EUR"));
    }

    @Test
    void updatePreferences_withInvalidCurrencyLength_returns400() throws Exception {
        mockMvc.perform(patch("/api/v1/users/me/preferences")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"currency":"TOOLONG"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.currency").exists());
    }
}
