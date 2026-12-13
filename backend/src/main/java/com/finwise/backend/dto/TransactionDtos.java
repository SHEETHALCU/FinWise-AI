package com.finwise.backend.dto;

import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Request and response DTOs for user transactions.
 */
public final class TransactionDtos {

    private TransactionDtos() {
    }

    public record CreateTransactionRequest(
            @NotBlank(message = "Merchant is required")
            @Size(max = 120, message = "Merchant must be at most 120 characters")
            String merchant,

            @NotNull(message = "Amount is required")
            @DecimalMin(value = "0.01", message = "Amount must be positive")
            BigDecimal amount,

            @NotNull(message = "Type is required")
            TransactionType type,

            @NotBlank(message = "Category is required")
            @Size(max = 60, message = "Category must be at most 60 characters")
            String category,

            @NotNull(message = "Date is required")
            LocalDate date,

            @Size(max = 500, message = "Notes must be at most 500 characters")
            String notes
    ) {
    }

    public record UpdateTransactionRequest(
            @NotBlank(message = "Merchant is required")
            @Size(max = 120, message = "Merchant must be at most 120 characters")
            String merchant,

            @NotNull(message = "Amount is required")
            @DecimalMin(value = "0.01", message = "Amount must be positive")
            BigDecimal amount,

            @NotNull(message = "Type is required")
            TransactionType type,

            @NotBlank(message = "Category is required")
            @Size(max = 60, message = "Category must be at most 60 characters")
            String category,

            @NotNull(message = "Date is required")
            LocalDate date,

            @Size(max = 500, message = "Notes must be at most 500 characters")
            String notes
    ) {
    }

    public record TransactionResponse(
            String id,
            String merchant,
            BigDecimal amount,
            TransactionType type,
            String category,
            LocalDate date,
            String notes,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static TransactionResponse from(TransactionDocument doc) {
            return new TransactionResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getMerchant(),
                    doc.getAmount(),
                    doc.getType(),
                    doc.getCategory(),
                    doc.getDate(),
                    doc.getNotes(),
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }
}
