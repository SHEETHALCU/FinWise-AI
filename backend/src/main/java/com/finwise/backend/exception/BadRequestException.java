package com.finwise.backend.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when a client request violates domain or input rules (HTTP 400).
 */
public class BadRequestException extends ApiException {

    public BadRequestException(String message) {
        super(HttpStatus.BAD_REQUEST, message);
    }
}
