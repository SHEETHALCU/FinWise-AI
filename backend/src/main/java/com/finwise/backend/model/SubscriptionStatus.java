package com.finwise.backend.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Lifecycle and AI-detection status for a subscription.
 */
public enum SubscriptionStatus {
    ACTIVE("active"),
    UNUSED("unused"),
    DUPLICATE("duplicate"),
    FORGOTTEN("forgotten"),
    CANCELLED("cancelled");

    private final String value;

    SubscriptionStatus(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static SubscriptionStatus fromValue(String raw) {
        if (raw == null) {
            return null;
        }
        for (SubscriptionStatus status : values()) {
            if (status.value.equalsIgnoreCase(raw) || status.name().equalsIgnoreCase(raw)) {
                return status;
            }
        }
        throw new IllegalArgumentException("Unknown subscription status: " + raw);
    }
}
