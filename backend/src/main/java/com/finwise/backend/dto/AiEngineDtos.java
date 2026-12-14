package com.finwise.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Request and response DTOs that mirror the Python AI-engine Pydantic schemas
 * (ai-engine/app/schemas.py). Field names use snake_case to match the JSON
 * the AI engine produces and consumes.
 *
 * <p>These are <em>integration-boundary</em> types only. They are never
 * exposed directly in the public REST API.
 */
public final class AiEngineDtos {

    private AiEngineDtos() {
    }

    // ── Shared ───────────────────────────────────────────────────────────────

    /**
     * Normalized transaction record sent to the AI engine.
     * Maps from {@link com.finwise.backend.model.TransactionDocument} per
     * INTEGRATION-CONTRACTS.md §3.1.
     */
    public record AiTransaction(
            @JsonProperty("transaction_id") String transactionId,
            @JsonProperty("tx_date") LocalDate txDate,
            float amount,
            String currency,
            @JsonProperty("merchant_name") String merchantName,
            String description,
            @JsonProperty("tx_type") String txType,   // "debit" | "credit"
            String category
    ) {
    }

    public record AiDebtItem(
            String name,
            float balance,
            @JsonProperty("apr_pct") float aprPct,
            @JsonProperty("minimum_payment") float minimumPayment
    ) {
    }

    public record AiSavingsGoal(
            String name,
            @JsonProperty("target_amount") float targetAmount,
            @JsonProperty("current_amount") float currentAmount,
            @JsonProperty("target_months") int targetMonths
    ) {
    }

    // ── Feature 1: Subscription Detection ────────────────────────────────────

    public record SubscriptionDetectRequest(
            @JsonProperty("userId") String userId,
            List<AiTransaction> transactions
    ) {
    }

    public record DetectedSubscription(
            @JsonProperty("canonical_merchant") String canonicalMerchant,
            @JsonProperty("service_category") String serviceCategory,
            String cadence,
            @JsonProperty("average_amount") float averageAmount,
            @JsonProperty("annualized_cost") float annualizedCost,
            int occurrences,
            @JsonProperty("last_charged_date") LocalDate lastChargedDate,
            @JsonProperty("next_renewal_date") LocalDate nextRenewalDate,
            float confidence,
            @JsonProperty("forgotten_risk") String forgottenRisk,
            @JsonProperty("matched_merchants") List<String> matchedMerchants
    ) {
    }

    public record DuplicateSubscriptionGroup(
            @JsonProperty("service_category") String serviceCategory,
            List<String> merchants,
            @JsonProperty("combined_monthly_cost") float combinedMonthlyCost,
            @JsonProperty("potential_monthly_savings") float potentialMonthlySavings
    ) {
    }

    public record SubscriptionSummary(
            @JsonProperty("total_subscriptions") int totalSubscriptions,
            @JsonProperty("estimated_monthly_spend") float estimatedMonthlySpend,
            @JsonProperty("estimated_annual_spend") float estimatedAnnualSpend,
            @JsonProperty("duplicate_group_count") int duplicateGroupCount,
            @JsonProperty("high_forgotten_risk_count") int highForgottenRiskCount
    ) {
    }

    public record SubscriptionDetectResponse(
            List<DetectedSubscription> subscriptions,
            @JsonProperty("duplicate_groups") List<DuplicateSubscriptionGroup> duplicateGroups,
            SubscriptionSummary summary
    ) {
    }

    // ── Feature 4: Budget Recommendations ────────────────────────────────────

    public record BudgetRecommendRequest(
            List<AiTransaction> transactions,
            @JsonProperty("monthly_income") Float monthlyIncome,
            List<AiDebtItem> debts,
            List<AiSavingsGoal> goals
    ) {
    }

    public record CategoryBudget(
            String category,
            @JsonProperty("current_monthly_avg") float currentMonthlyAvg,
            @JsonProperty("recommended_limit") float recommendedLimit,
            @JsonProperty("potential_savings") float potentialSavings
    ) {
    }

    public record SavingsAction(
            String title,
            @JsonProperty("estimated_monthly_savings") float estimatedMonthlySavings,
            String rationale
    ) {
    }

    public record BudgetRecommendResponse(
            @JsonProperty("estimated_monthly_income") float estimatedMonthlyIncome,
            @JsonProperty("fixed_obligations") float fixedObligations,
            @JsonProperty("discretionary_target") float discretionaryTarget,
            @JsonProperty("recommended_savings_target") float recommendedSavingsTarget,
            @JsonProperty("category_budgets") List<CategoryBudget> categoryBudgets,
            List<SavingsAction> actions,
            @JsonProperty("debt_strategy_tip") String debtStrategyTip
    ) {
    }

    // ── Feature 5: Assistant Chat ─────────────────────────────────────────────

    public record AssistantChatRequest(
            @JsonProperty("userId") String userId,
            String message,
            Map<String, Object> context,
            List<AiTransaction> transactions,
            @JsonProperty("monthly_income") Float monthlyIncome,
            List<AiDebtItem> debts,
            List<AiSavingsGoal> goals
    ) {
    }

    public record AssistantChatResponse(
            String answer,
            @JsonProperty("used_llm") boolean usedLlm,
            String disclaimer
    ) {
    }
}
