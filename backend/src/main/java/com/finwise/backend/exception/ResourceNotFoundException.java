package com.finwise.backend.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when a requested resource cannot be found (HTTP 404).
 */
public class ResourceNotFoundException extends ApiException {

    public ResourceNotFoundException(String message) {
        super(HttpStatus.NOT_FOUND, message);
    }
}
