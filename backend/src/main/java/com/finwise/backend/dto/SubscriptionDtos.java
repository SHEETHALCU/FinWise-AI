package com.finwise.backend.dto;

import com.finwise.backend.model.BillingCycle;
import com.finwise.backend.model.SubscriptionDocument;
import com.finwise.backend.model.SubscriptionStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Request and response DTOs for user subscriptions.
 * Field names follow INTEGRATION-CONTRACTS.md §2 subscriptions table.
 */
public final class SubscriptionDtos {

    private SubscriptionDtos() {
    }

    public record CreateSubscriptionRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,

            @Size(max = 60, message = "Category must be at most 60 characters")
            String category,

            @NotNull(message = "Amount is required")
            @DecimalMin(value = "0.01", message = "Amount must be positive")
            BigDecimal amount,

            @NotNull(message = "Billing cycle is required")
            BillingCycle billingCycle,

            LocalDate nextRenewalDate,
            LocalDate lastChargedDate,

            SubscriptionStatus status,

            String duplicateOf,
            String duplicateOfId,

            Double confidence,
            Integer lastUsedDaysAgo,
            String aiInsight
    ) {
    }

    public record UpdateSubscriptionRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,

            @Size(max = 60, message = "Category must be at most 60 characters")
            String category,

            @NotNull(message = "Amount is required")
            @DecimalMin(value = "0.01", message = "Amount must be positive")
            BigDecimal amount,

            @NotNull(message = "Billing cycle is required")
            BillingCycle billingCycle,

            LocalDate nextRenewalDate,
            LocalDate lastChargedDate,

            SubscriptionStatus status,

            String duplicateOf,
            String duplicateOfId,

            Double confidence,
            Integer lastUsedDaysAgo,
            String aiInsight
    ) {
    }

    public record SubscriptionResponse(
            String id,
            String name,
            String category,
            BigDecimal amount,
            BillingCycle billingCycle,
            LocalDate nextRenewalDate,
            LocalDate lastChargedDate,
            SubscriptionStatus status,
            String duplicateOf,
            String duplicateOfId,
            Double confidence,
            Integer lastUsedDaysAgo,
            String aiInsight,
            List<String> sourceTransactionIds,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static SubscriptionResponse from(SubscriptionDocument doc) {
            return new SubscriptionResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getName(),
                    doc.getCategory(),
                    doc.getAmount(),
                    doc.getBillingCycle(),
                    doc.getNextRenewalDate(),
                    doc.getLastChargedDate(),
                    doc.getStatus(),
                    doc.getDuplicateOf(),
                    doc.getDuplicateOfId() != null ? doc.getDuplicateOfId().toHexString() : null,
                    doc.getConfidence(),
                    doc.getLastUsedDaysAgo(),
                    doc.getAiInsight(),
                    doc.getSourceTransactionIds() != null
                            ? doc.getSourceTransactionIds().stream()
                                    .map(oid -> oid.toHexString())
                                    .toList()
                            : List.of(),
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }
}
