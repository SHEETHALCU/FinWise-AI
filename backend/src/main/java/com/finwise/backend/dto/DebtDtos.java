package com.finwise.backend.dto;

import com.finwise.backend.model.DebtDocument;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Request and response DTOs for user debts.
 *
 * <p>Contract field mappings (INTEGRATION-CONTRACTS.md §2 debts):
 * <ul>
 *   <li>{@code principal}    → frontend {@code originalAmount}</li>
 *   <li>{@code interestRate} → frontend {@code apr}</li>
 * </ul>
 */
public final class DebtDtos {

    private DebtDtos() {
    }

    public record CreateDebtRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,

            @Size(max = 120, message = "Lender must be at most 120 characters")
            String lender,

            @NotNull(message = "Original amount is required")
            @DecimalMin(value = "0.01", message = "Original amount must be positive")
            BigDecimal originalAmount,

            @NotNull(message = "Balance is required")
            @DecimalMin(value = "0.00", message = "Balance cannot be negative")
            BigDecimal balance,

            @DecimalMin(value = "0.00", message = "APR cannot be negative")
            BigDecimal apr,

            @DecimalMin(value = "0.00", message = "Minimum payment cannot be negative")
            BigDecimal minimumPayment,

            LocalDate dueDate
    ) {
    }

    public record UpdateDebtRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,

            @Size(max = 120, message = "Lender must be at most 120 characters")
            String lender,

            @NotNull(message = "Original amount is required")
            @DecimalMin(value = "0.01", message = "Original amount must be positive")
            BigDecimal originalAmount,

            @NotNull(message = "Balance is required")
            @DecimalMin(value = "0.00", message = "Balance cannot be negative")
            BigDecimal balance,

            @DecimalMin(value = "0.00", message = "APR cannot be negative")
            BigDecimal apr,

            @DecimalMin(value = "0.00", message = "Minimum payment cannot be negative")
            BigDecimal minimumPayment,

            LocalDate dueDate
    ) {
    }

    /**
     * Response DTO. Field names follow the frontend contract:
     * {@code originalAmount} for principal, {@code apr} for interest rate.
     */
    public record DebtResponse(
            String id,
            String name,
            String lender,
            BigDecimal originalAmount,
            BigDecimal balance,
            BigDecimal apr,
            BigDecimal minimumPayment,
            LocalDate dueDate,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static DebtResponse from(DebtDocument doc) {
            return new DebtResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getName(),
                    doc.getLender(),
                    doc.getPrincipal(),       // principal → originalAmount
                    doc.getBalance(),
                    doc.getInterestRate(),    // interestRate → apr
                    doc.getMinimumPayment(),
                    doc.getDueDate(),
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }
}
