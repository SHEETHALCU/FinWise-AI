package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import com.finwise.backend.dto.AiEngineDtos.AssistantChatRequest;
import com.finwise.backend.dto.AiEngineDtos.AssistantChatResponse;
import com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectRequest;
import com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.ExchangeFunction;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

/**
 * Tests for {@link AiEngineClient} using a stubbed {@link ExchangeFunction} to simulate
 * HTTP responses. No external process or test-only dependency required.
 */
class AiEngineClientTest {

    /** Build an {@link AiEngineClient} whose HTTP layer always returns the given JSON body. */
    private AiEngineClient clientReturning(HttpStatus status, String body) {
        ExchangeFunction exchangeFn = request -> Mono.just(
                ClientResponse.create(status)
                        .header("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                        .body(body)
                        .build()
        );
        WebClient webClient = WebClient.builder()
                .exchangeFunction(exchangeFn)
                .build();
        return new AiEngineClient(webClient);
    }

    /** Build an {@link AiEngineClient} whose HTTP layer always throws a connection error. */
    private AiEngineClient clientThrowing(RuntimeException ex) {
        ExchangeFunction exchangeFn = request -> Mono.error(ex);
        WebClient webClient = WebClient.builder()
                .exchangeFunction(exchangeFn)
                .build();
        return new AiEngineClient(webClient);
    }

    // ── Assistant chat ────────────────────────────────────────────────────────

    @Test
    void chat_whenAiReturnsValidResponse_returnsParsedResult() {
        AiEngineClient client = clientReturning(HttpStatus.OK, """
                {
                  "answer": "You spent $200 on groceries.",
                  "used_llm": true,
                  "disclaimer": "AI-generated content."
                }
                """);

        AssistantChatRequest request = new AssistantChatRequest(
                "user123", "What did I spend?", null, List.of(), null, List.of(), List.of()
        );

        AssistantChatResponse response = client.chat(request);

        assertNotNull(response);
        assertEquals("You spent $200 on groceries.", response.answer());
        assertEquals(true, response.usedLlm());
    }

    @Test
    void chat_whenAiReturns500_returnsNull() {
        AiEngineClient client = clientReturning(HttpStatus.INTERNAL_SERVER_ERROR,
                "Internal Server Error");

        AssistantChatRequest request = new AssistantChatRequest(
                "user123", "Hello", null, List.of(), null, List.of(), List.of()
        );

        AssistantChatResponse response = client.chat(request);

        assertNull(response);
    }

    @Test
    void chat_whenConnectionError_returnsNull() {
        // Simulate a network-level error (not an HTTP response) using a RuntimeException.
        // AiEngineClient catches all Exception subclasses and returns null.
        AiEngineClient client = clientThrowing(new RuntimeException("Connection refused"));

        AssistantChatRequest request = new AssistantChatRequest(
                "user123", "Hello", null, List.of(), null, List.of(), List.of()
        );

        AssistantChatResponse response = client.chat(request);

        assertNull(response);
    }

    // ── Subscription detection ────────────────────────────────────────────────

    @Test
    void detectSubscriptions_whenAiReturnsValidResponse_returnsParsedResult() {
        AiEngineClient client = clientReturning(HttpStatus.OK, """
                {
                  "subscriptions": [],
                  "duplicate_groups": [],
                  "summary": {
                    "total_subscriptions": 0,
                    "estimated_monthly_spend": 0.0,
                    "estimated_annual_spend": 0.0,
                    "duplicate_group_count": 0,
                    "high_forgotten_risk_count": 0
                  }
                }
                """);

        SubscriptionDetectRequest request = new SubscriptionDetectRequest("user123", List.of());

        SubscriptionDetectResponse response = client.detectSubscriptions(request);

        assertNotNull(response);
        assertEquals(0, response.subscriptions().size());
        assertEquals(0, response.summary().totalSubscriptions());
    }

    @Test
    void detectSubscriptions_whenAiReturns503_returnsNull() {
        AiEngineClient client = clientReturning(HttpStatus.SERVICE_UNAVAILABLE,
                "Service unavailable");

        SubscriptionDetectRequest request = new SubscriptionDetectRequest("user123", List.of());

        SubscriptionDetectResponse response = client.detectSubscriptions(request);

        assertNull(response);
    }
}
