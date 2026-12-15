package com.finwise.backend.service;

import com.finwise.backend.dto.AiEngineDtos.AssistantChatRequest;
import com.finwise.backend.dto.AiEngineDtos.AssistantChatResponse;
import com.finwise.backend.dto.AiEngineDtos.BudgetRecommendRequest;
import com.finwise.backend.dto.AiEngineDtos.BudgetRecommendResponse;
import com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectRequest;
import com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectResponse;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientRequestException;
import org.springframework.web.reactive.function.client.WebClientResponseException;
import reactor.core.publisher.Mono;

/**
 * HTTP client wrapper for the FinWise AI engine.
 *
 * <p>All calls are synchronous from the caller's perspective (blocking on the reactive result).
 * Timeouts, network errors, and non-2xx responses are caught and returned as {@code null} so
 * callers can degrade gracefully without propagating AI failures to users.
 */
@Service
public class AiEngineClient {

    private static final Logger log = LoggerFactory.getLogger(AiEngineClient.class);
    private static final Duration BLOCK_TIMEOUT = Duration.ofSeconds(35);

    private final WebClient webClient;

    public AiEngineClient(@Qualifier("aiEngineWebClient") WebClient webClient) {
        this.webClient = webClient;
    }

    /**
     * Calls {@code POST /v1/subscriptions/analyze} and returns the response,
     * or {@code null} if the AI engine is unavailable or returns an error.
     */
    public SubscriptionDetectResponse detectSubscriptions(SubscriptionDetectRequest request) {
        return post("/v1/subscriptions/analyze", request, SubscriptionDetectResponse.class);
    }

    /**
     * Calls {@code POST /api/v1/budget/recommend} and returns the response,
     * or {@code null} if the AI engine is unavailable or returns an error.
     */
    public BudgetRecommendResponse recommendBudget(BudgetRecommendRequest request) {
        return post("/api/v1/budget/recommend", request, BudgetRecommendResponse.class);
    }

    /**
     * Calls {@code POST /v1/assistant/chat} and returns the response,
     * or {@code null} if the AI engine is unavailable or returns an error.
     */
    public AssistantChatResponse chat(AssistantChatRequest request) {
        return post("/v1/assistant/chat", request, AssistantChatResponse.class);
    }

    // ── Internal ─────────────────────────────────────────────────────────────

    private <T> T post(String path, Object body, Class<T> responseType) {
        try {
            return webClient.post()
                    .uri(path)
                    .bodyValue(body)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, response ->
                            response.bodyToMono(String.class)
                                    .flatMap(errorBody -> {
                                        log.warn("AI engine returned {} for {}: {}",
                                                response.statusCode(), path, errorBody);
                                        return Mono.empty();
                                    })
                    )
                    .bodyToMono(responseType)
                    .block(BLOCK_TIMEOUT);
        } catch (WebClientResponseException ex) {
            log.warn("AI engine HTTP error for {}: {} {}", path, ex.getStatusCode(), ex.getMessage());
            return null;
        } catch (WebClientRequestException ex) {
            log.warn("AI engine connection error for {}: {}", path, ex.getMessage());
            return null;
        } catch (Exception ex) {
            log.error("Unexpected error calling AI engine at {}", path, ex);
            return null;
        }
    }
}
