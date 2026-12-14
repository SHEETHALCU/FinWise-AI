package com.finwise.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuration properties for the FinWise AI engine HTTP client.
 */
@ConfigurationProperties(prefix = "app.ai-engine")
public record AiEngineProperties(
        String baseUrl,
        long connectTimeoutMs,
        long responseTimeoutMs
) {
}
