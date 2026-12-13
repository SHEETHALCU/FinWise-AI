package com.finwise.backend.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when creating a resource conflicts with existing state (HTTP 409).
 */
public class ConflictException extends ApiException {

    public ConflictException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}
