package com.finwise.backend.dto;

import com.finwise.backend.model.FinancialGoalDocument;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Request and response DTOs for user financial goals.
 *
 * <p>Contract field mappings (INTEGRATION-CONTRACTS.md §2 financial_goals):
 * <ul>
 *   <li>{@code title}    → frontend {@code name}</li>
 *   <li>{@code deadline} → frontend {@code targetDate}</li>
 * </ul>
 */
public final class FinancialGoalDtos {

    private FinancialGoalDtos() {
    }

    public record CreateGoalRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,                      // → stored as title

            @NotNull(message = "Target amount is required")
            @DecimalMin(value = "0.01", message = "Target amount must be positive")
            BigDecimal targetAmount,

            @DecimalMin(value = "0.00", message = "Current amount cannot be negative")
            BigDecimal currentAmount,

            @DecimalMin(value = "0.00", message = "Monthly contribution cannot be negative")
            BigDecimal monthlyContribution,

            LocalDate targetDate              // → stored as deadline
    ) {
    }

    public record UpdateGoalRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,

            @NotNull(message = "Target amount is required")
            @DecimalMin(value = "0.01", message = "Target amount must be positive")
            BigDecimal targetAmount,

            @DecimalMin(value = "0.00", message = "Current amount cannot be negative")
            BigDecimal currentAmount,

            @DecimalMin(value = "0.00", message = "Monthly contribution cannot be negative")
            BigDecimal monthlyContribution,

            LocalDate targetDate
    ) {
    }

    /**
     * Response DTO. Frontend field names: {@code name} for title, {@code targetDate} for deadline.
     */
    public record GoalResponse(
            String id,
            String name,                      // ← title
            BigDecimal targetAmount,
            BigDecimal currentAmount,
            BigDecimal monthlyContribution,
            LocalDate targetDate,             // ← deadline
            Instant createdAt,
            Instant updatedAt
    ) {
        public static GoalResponse from(FinancialGoalDocument doc) {
            return new GoalResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getTitle(),           // title → name
                    doc.getTargetAmount(),
                    doc.getCurrentAmount(),
                    doc.getMonthlyContribution(),
                    doc.getDeadline(),        // deadline → targetDate
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }
}
