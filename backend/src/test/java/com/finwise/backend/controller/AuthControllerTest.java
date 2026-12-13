package com.finwise.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.dto.AuthDtos.AuthResponse;
import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.model.UserPreferences;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.AuthService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(AuthController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void register_whenValidPayload_returns201AndAuthResponse() throws Exception {
        UserProfileResponse profile = new UserProfileResponse(
                new ObjectId().toHexString(),
                "Aarav Sharma",
                "aarav@finwise.ai",
                BigDecimal.ZERO,
                "user",
                "Personal Plan",
                "user",
                new UserPreferences(),
                Instant.parse("2026-12-13T00:00:00Z")
        );
        when(authService.register(any()))
                .thenReturn(new AuthResponse("jwt-token", "Bearer", 86400L, profile));

        String body = """
                {
                  "name": "Aarav Sharma",
                  "email": "aarav@finwise.ai",
                  "password": "Password123!"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").value("jwt-token"))
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.email").value("aarav@finwise.ai"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());
    }

    @Test
    void register_whenInvalidPayload_returns400WithValidationErrors() throws Exception {
        String body = """
                {
                  "name": "",
                  "email": "not-an-email",
                  "password": "short"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.validationErrors.name").exists())
                .andExpect(jsonPath("$.validationErrors.email").exists())
                .andExpect(jsonPath("$.validationErrors.password").exists());
    }

    @Test
    void login_whenValidPayload_returns200AndAuthResponse() throws Exception {
        UserProfileResponse profile = new UserProfileResponse(
                new ObjectId().toHexString(),
                "Aarav Sharma",
                "aarav@finwise.ai",
                BigDecimal.ZERO,
                "user",
                "Personal Plan",
                "user",
                new UserPreferences(),
                Instant.parse("2026-12-13T00:00:00Z")
        );
        when(authService.login(any()))
                .thenReturn(new AuthResponse("jwt-token", "Bearer", 86400L, profile));

        String body = """
                {
                  "email": "aarav@finwise.ai",
                  "password": "Password123!"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("jwt-token"))
                .andExpect(jsonPath("$.user.email").value("aarav@finwise.ai"));
    }

    @Test
    void getMe_withoutToken_returns401JsonError() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Authentication required"))
                .andExpect(jsonPath("$.path").value("/api/v1/auth/me"));
    }

    @Test
    void getMe_withInvalidBearerToken_returns401JsonError() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Authentication required"));
    }

    @Test
    void getMe_withValidBearerToken_usesAuthenticatedUserIdFromJwt() throws Exception {
        ObjectId userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Aarav Sharma");
        user.setEmail("aarav@finwise.ai");
        user.setPasswordHash("bcrypt-hash");

        String token = jwtService.generateToken(user);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(authService.getCurrentUser(userId)).thenReturn(UserProfileResponse.from(user));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId.toHexString()))
                .andExpect(jsonPath("$.email").value("aarav@finwise.ai"))
                .andExpect(jsonPath("$.name").value("Aarav Sharma"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        verify(authService).getCurrentUser(userId);
    }
}
