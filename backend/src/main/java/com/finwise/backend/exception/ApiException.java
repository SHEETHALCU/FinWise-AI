package com.finwise.backend.exception;

import org.springframework.http.HttpStatus;

/**
 * Base runtime exception for domain errors mapped to HTTP status codes.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
