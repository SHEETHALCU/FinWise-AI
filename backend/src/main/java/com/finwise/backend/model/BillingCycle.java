package com.finwise.backend.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Recurrence cadence for a subscription.
 */
public enum BillingCycle {
    WEEKLY("weekly"),
    BIWEEKLY("biweekly"),
    MONTHLY("monthly"),
    QUARTERLY("quarterly"),
    YEARLY("yearly");

    private final String value;

    BillingCycle(String value) {
        this.value = value;
    }

    @JsonValue
    public String getValue() {
        return value;
    }

    @JsonCreator
    public static BillingCycle fromValue(String raw) {
        if (raw == null) {
            return null;
        }
        for (BillingCycle cycle : values()) {
            if (cycle.value.equalsIgnoreCase(raw) || cycle.name().equalsIgnoreCase(raw)) {
                return cycle;
            }
        }
        throw new IllegalArgumentException("Unknown billing cycle: " + raw);
    }
}
