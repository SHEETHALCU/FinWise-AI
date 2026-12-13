package com.finwise.backend.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Sender role in an AI assistant conversation.
 */
public enum MessageRole {
    USER("user"),
    ASSISTANT("assistant");

    private final String value;

    MessageRole(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static MessageRole fromValue(String raw) {
        if (raw == null) {
            return null;
        }
        for (MessageRole role : values()) {
            if (role.value.equalsIgnoreCase(raw) || role.name().equalsIgnoreCase(raw)) {
                return role;
            }
        }
        throw new IllegalArgumentException("Unknown message role: " + raw);
    }
}
