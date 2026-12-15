package com.finwise.backend.exception;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.security.JwtAuthenticationFilter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(
        controllers = GlobalExceptionHandlerTest.DummyValidationController.class,
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.ASSIGNABLE_TYPE,
                classes = {SecurityConfig.class, JwtAuthenticationFilter.class}
        )
)
@AutoConfigureMockMvc(addFilters = false)
@Import({GlobalExceptionHandlerTest.DummyValidationController.class, GlobalExceptionHandler.class})
class GlobalExceptionHandlerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void whenRequestBodyValidationFails_returns400WithValidationErrors() throws Exception {
        String invalidBody = """
                {
                  "name": "",
                  "amount": -10
                }
                """;

        mockMvc.perform(post("/api/v1/test/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.path").value("/api/v1/test/items"))
                .andExpect(jsonPath("$.validationErrors.name").value("Name is required"))
                .andExpect(jsonPath("$.validationErrors.amount").value("Amount must be positive"));
    }

    @Test
    void whenMethodParamValidationFails_returns400WithValidationErrors() throws Exception {
        mockMvc.perform(get("/api/v1/test/items").param("limit", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.path").value("/api/v1/test/items"))
                .andExpect(jsonPath("$.validationErrors.limit").exists());
    }

    @Test
    void whenJsonIsMalformed_returns400AndOmitsEmptyValidationErrors() throws Exception {
        mockMvc.perform(post("/api/v1/test/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Malformed JSON request"))
                .andExpect(jsonPath("$.path").value("/api/v1/test/items"))
                .andExpect(jsonPath("$.validationErrors").doesNotExist());
    }

    @Test
    void whenMissingRequestParameter_returns400AndOmitsValidationErrors() throws Exception {
        mockMvc.perform(get("/api/v1/test/items"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Missing required request parameter: limit"))
                .andExpect(jsonPath("$.validationErrors").doesNotExist());
    }

    @Test
    void whenResourceNotFoundExceptionThrown_returns404AndOmitsValidationErrors() throws Exception {
        mockMvc.perform(get("/api/v1/test/not-found"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Test item not found"))
                .andExpect(jsonPath("$.path").value("/api/v1/test/not-found"))
                .andExpect(jsonPath("$.timestamp").exists())
                .andExpect(jsonPath("$.validationErrors").doesNotExist());
    }

    @Test
    void whenBadRequestExceptionThrown_returns400AndOmitsValidationErrors() throws Exception {
        mockMvc.perform(get("/api/v1/test/bad-request"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.message").value("Invalid test filter"))
                .andExpect(jsonPath("$.path").value("/api/v1/test/bad-request"))
                .andExpect(jsonPath("$.validationErrors").doesNotExist());
    }

    @Test
    void whenUnexpectedExceptionThrown_returns500WithoutInternalDetails() throws Exception {
        mockMvc.perform(get("/api/v1/test/unexpected"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.error").value("Internal Server Error"))
                .andExpect(jsonPath("$.message").value("An unexpected internal error occurred"))
                .andExpect(jsonPath("$.path").value("/api/v1/test/unexpected"))
                .andExpect(jsonPath("$.validationErrors").doesNotExist())
                .andExpect(content().string(not(containsString("internal secret stack info"))));
    }

    @RestController
    @RequestMapping("/api/v1/test")
    static class DummyValidationController {

        @PostMapping("/items")
        String createItem(@Valid @RequestBody DummyRequest request) {
            return request.name();
        }

        @GetMapping("/items")
        int listItems(@RequestParam @Min(1) int limit) {
            return limit;
        }

        @GetMapping("/not-found")
        String triggerNotFound() {
            throw new ResourceNotFoundException("Test item not found");
        }

        @GetMapping("/bad-request")
        String triggerBadRequest() {
            throw new BadRequestException("Invalid test filter");
        }

        @GetMapping("/unexpected")
        String triggerUnexpected() {
            throw new IllegalStateException("internal secret stack info");
        }
    }

    record DummyRequest(
            @NotBlank(message = "Name is required")
            String name,
            @Positive(message = "Amount must be positive")
            double amount
    ) {
    }
}
