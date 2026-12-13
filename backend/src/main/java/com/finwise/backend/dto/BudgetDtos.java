package com.finwise.backend.dto;

import com.finwise.backend.model.BudgetDocument;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Request and response DTOs for monthly category budgets.
 */
public final class BudgetDtos {

    private BudgetDtos() {
    }

    public record CreateBudgetRequest(
            @NotBlank(message = "Category is required")
            @Size(max = 60, message = "Category must be at most 60 characters")
            String category,

            @NotNull(message = "Budget limit is required")
            @DecimalMin(value = "0.01", message = "Budget limit must be positive")
            BigDecimal limit,

            String periodKey,
            String period
    ) {
    }

    public record UpdateBudgetRequest(
            @NotBlank(message = "Category is required")
            @Size(max = 60, message = "Category must be at most 60 characters")
            String category,

            @NotNull(message = "Budget limit is required")
            @DecimalMin(value = "0.01", message = "Budget limit must be positive")
            BigDecimal limit,

            String periodKey,
            String period
    ) {
    }

    public record BudgetResponse(
            String id,
            String category,
            BigDecimal limit,
            BigDecimal spent,
            String periodKey,
            String period,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static BudgetResponse from(BudgetDocument doc) {
            return new BudgetResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getCategory(),
                    doc.getLimitAmount(),
                    doc.getSpent(),
                    doc.getPeriodKey(),
                    doc.getPeriod(),
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }
}
