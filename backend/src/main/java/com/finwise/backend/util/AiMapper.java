package com.finwise.backend.util;

import com.finwise.backend.dto.AiEngineDtos.AiDebtItem;
import com.finwise.backend.dto.AiEngineDtos.AiSavingsGoal;
import com.finwise.backend.dto.AiEngineDtos.AiTransaction;
import com.finwise.backend.model.DebtDocument;
import com.finwise.backend.model.FinancialGoalDocument;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Maps domain documents to AI-engine DTO types.
 * Conversion to {@code float} happens here, at the integration boundary only —
 * never before persisting or after receiving from the database.
 */
public final class AiMapper {

    private AiMapper() {
    }

    /**
     * Maps a {@link TransactionDocument} to the AI engine's {@link AiTransaction}.
     *
     * <p>Contract (INTEGRATION-CONTRACTS.md §3.1):
     * <ul>
     *   <li>{@code expense} → {@code tx_type = "debit"}</li>
     *   <li>{@code income}  → {@code tx_type = "credit"}</li>
     *   <li>{@code notes}   → {@code description} (empty string when null)</li>
     *   <li>{@code amount}  converted to positive float only at this boundary</li>
     * </ul>
     */
    public static AiTransaction toAiTransaction(TransactionDocument tx, String currency) {
        String txType = tx.getType() == TransactionType.EXPENSE ? "debit" : "credit";
        float amount = tx.getAmount() != null ? tx.getAmount().floatValue() : 0f;
        String description = tx.getNotes() != null ? tx.getNotes() : "";
        return new AiTransaction(
                tx.getId() != null ? tx.getId().toHexString() : "",
                tx.getDate(),
                amount,
                currency != null ? currency : "USD",
                tx.getMerchant(),
                description,
                txType,
                tx.getCategory()
        );
    }

    public static List<AiTransaction> toAiTransactions(
            List<TransactionDocument> transactions, String currency
    ) {
        return transactions.stream()
                .map(tx -> toAiTransaction(tx, currency))
                .toList();
    }

    /**
     * Maps a {@link DebtDocument} to the AI engine's {@link AiDebtItem}.
     * Null monetary fields default to 0 as required by the AI schema.
     */
    public static AiDebtItem toAiDebtItem(DebtDocument debt) {
        float balance = safeFloat(debt.getBalance());
        float apr = safeFloat(debt.getInterestRate());
        float minPayment = safeFloat(debt.getMinimumPayment());
        return new AiDebtItem(debt.getName(), balance, apr, minPayment);
    }

    /**
     * Maps a {@link FinancialGoalDocument} to the AI engine's {@link AiSavingsGoal}.
     * {@code deadline} is converted to months remaining (minimum 1); defaults to 12
     * when no deadline is set.
     */
    public static AiSavingsGoal toAiSavingsGoal(FinancialGoalDocument goal) {
        float target = safeFloat(goal.getTargetAmount());
        float current = safeFloat(goal.getCurrentAmount());
        int targetMonths = 12;
        if (goal.getDeadline() != null) {
            long months = ChronoUnit.MONTHS.between(LocalDate.now(), goal.getDeadline());
            targetMonths = (int) Math.max(1, months);
        }
        return new AiSavingsGoal(goal.getTitle(), target, current, targetMonths);
    }

    private static float safeFloat(BigDecimal value) {
        return value != null ? value.floatValue() : 0f;
    }
}
