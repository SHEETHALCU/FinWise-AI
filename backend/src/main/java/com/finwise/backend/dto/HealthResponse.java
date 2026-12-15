package com.finwise.backend.dto;

import java.time.Instant;

/**
 * Response payload returned by GET /api/v1/health.
 */
public record HealthResponse(
        String status,
        String db,
        String service,
        Instant timestamp
) {
    public static HealthResponse healthy(String serviceName) {
        return new HealthResponse("ok", "ok", serviceName, Instant.now());
    }

    public static HealthResponse degraded(String serviceName) {
        return new HealthResponse("degraded", "error", serviceName, Instant.now());
    }
}
