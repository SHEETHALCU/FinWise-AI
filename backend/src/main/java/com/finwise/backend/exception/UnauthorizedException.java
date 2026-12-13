package com.finwise.backend.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when authentication fails or credentials/tokens are invalid (HTTP 401).
 */
public class UnauthorizedException extends ApiException {

    public UnauthorizedException(String message) {
        super(HttpStatus.UNAUTHORIZED, message);
    }
}
