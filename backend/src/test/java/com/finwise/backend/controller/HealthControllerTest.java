package com.finwise.backend.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.dto.HealthResponse;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.service.HealthService;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        controllers = HealthController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = {SecurityConfig.class, JwtAuthenticationFilter.class}
        )
)
@AutoConfigureMockMvc(addFilters = false)
class HealthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HealthService healthService;

    @Test
    void getHealth_whenHealthy_returns200AndHealthyPayload() throws Exception {
        when(healthService.checkHealth()).thenReturn(
                new HealthResponse("ok", "ok", "finwise-backend", Instant.parse("2026-12-13T00:00:00Z"))
        );

        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"))
                .andExpect(jsonPath("$.db").value("ok"))
                .andExpect(jsonPath("$.service").value("finwise-backend"))
                .andExpect(jsonPath("$.timestamp").value("2026-12-13T00:00:00Z"));
    }

    @Test
    void getHealth_whenMongoUnavailable_returns503AndDegradedPayload() throws Exception {
        when(healthService.checkHealth()).thenReturn(
                new HealthResponse("degraded", "error", "finwise-backend", Instant.parse("2026-12-13T00:00:00Z"))
        );

        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value("degraded"))
                .andExpect(jsonPath("$.db").value("error"))
                .andExpect(jsonPath("$.service").value("finwise-backend"))
                .andExpect(jsonPath("$.timestamp").value("2026-12-13T00:00:00Z"));
    }

    @Test
    void getHealth_whenUnexpectedExceptionOccurs_returns500WithoutLeakingDetails() throws Exception {
        when(healthService.checkHealth())
                .thenThrow(new RuntimeException("mongodb://admin:secret@internal-db:27017"));

        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.error").value("Internal Server Error"))
                .andExpect(jsonPath("$.message").value("An unexpected internal error occurred"))
                .andExpect(jsonPath("$.path").value("/api/v1/health"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.validationErrors").doesNotExist())
                .andExpect(content().string(not(containsString("secret"))))
                .andExpect(content().string(not(containsString("internal-db"))));
    }
}
