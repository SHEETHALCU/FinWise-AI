package com.finwise.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * Request DTOs for user profile and preference updates.
 */
public final class UserDtos {

    private UserDtos() {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 100, message = "Name must be at most 100 characters")
            String name,

            @DecimalMin(value = "0.00", message = "Monthly income target cannot be negative")
            BigDecimal monthlyIncomeTarget
    ) {
    }

    public record UpdatePreferencesRequest(
            @Size(min = 3, max = 3, message = "Currency must be a 3-letter ISO code")
            String currency,

            Boolean renewalAlerts,

            @Min(value = 1, message = "Renewal alert days must be at least 1")
            @Max(value = 90, message = "Renewal alert days must be at most 90")
            Integer renewalAlertDays,

            Boolean budgetAlerts,

            Boolean aiWeeklyDigest
    ) {
    }
}
