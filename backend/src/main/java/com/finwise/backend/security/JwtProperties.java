package com.finwise.backend.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * JWT signing and expiration settings bound from app.jwt.*.
 */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
        String secret,
        long expirationMs
) {
}
