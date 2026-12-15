from app.ml.patterns import analyze_spending_patterns
from app.ml.subscriptions import detect_subscriptions
from app.schemas import (
    BudgetRecommendRequest,
    BudgetRecommendResponse,
    CategoryBudget,
    DebtItem,
    SavingsAction,
)

_DISCRETIONARY_CATEGORIES = {"entertainment", "shopping", "food", "travel", "other"}

#computes personalized category caps, goal-aware savings targets, and prioritized savings actions using outputs from modules 1 and 3.
def recommend_budget_and_savings(
    request: BudgetRecommendRequest,
) -> BudgetRecommendResponse:
    """Generate personalized category budgets, savings targets, and debt tips."""
    sub_report = detect_subscriptions(request.transactions)
    pattern_report = analyze_spending_patterns(request.transactions)

    num_months = max(1, len(pattern_report.monthly_trends))
    avg_observed_income = (
        sum(m.total_income for m in pattern_report.monthly_trends) / num_months
        if pattern_report.monthly_trends
        else 0.0
    )
    monthly_income = round(
        request.monthly_income
        if request.monthly_income is not None and request.monthly_income > 0
        else avg_observed_income,
        2,
    )

    debt_minimums = sum(d.minimum_payment for d in request.debts)
    fixed_obligations = round(
        sub_report.summary.estimated_monthly_spend + debt_minimums, 2
    )

    goal_monthly_need = sum(
        max(0.0, g.target_amount - g.current_amount) / g.target_months
        for g in request.goals
    )
    baseline_savings = monthly_income * 0.20 if monthly_income > 0 else 0.0
    available_after_fixed = max(0.0, monthly_income - fixed_obligations)
    recommended_savings = round(
        min(available_after_fixed * 0.5, max(baseline_savings, goal_monthly_need)),
        2,
    )
    discretionary_target = round(
        max(0.0, monthly_income - fixed_obligations - recommended_savings), 2
    )

    category_budgets: list[CategoryBudget] = []
    for cat_spend in pattern_report.category_breakdown:
        current_avg = round(cat_spend.total_amount / num_months, 2)
        if cat_spend.category in _DISCRETIONARY_CATEGORIES:
            recommended_limit = round(current_avg * 0.85, 2)
        else:
            recommended_limit = current_avg
        category_budgets.append(
            CategoryBudget(
                category=cat_spend.category,
                current_monthly_avg=current_avg,
                recommended_limit=recommended_limit,
                potential_savings=round(max(0.0, current_avg - recommended_limit), 2),
            )
        )

    actions: list[SavingsAction] = []
    for dup in sub_report.duplicate_groups:
        actions.append(
            SavingsAction(
                title=f"Consolidate {dup.service_category.replace('_', ' ')} subscriptions",
                estimated_monthly_savings=dup.potential_monthly_savings,
                rationale=(
                    f"You have overlapping services ({', '.join(dup.merchants)}) "
                    f"costing ${dup.combined_monthly_cost:.2f}/mo combined."
                ),
            )
        )

    for sub in sub_report.subscriptions:
        if sub.forgotten_risk == "high" and sub.service_category not in {
            d.service_category for d in sub_report.duplicate_groups
        }:
            monthly_sub = round(sub.annualized_cost / 12.0, 2)
            actions.append(
                SavingsAction(
                    title=f"Review small recurring charge: {sub.canonical_merchant}",
                    estimated_monthly_savings=monthly_sub,
                    rationale=(
                        f"Recurring {sub.cadence} charge of ${sub.average_amount:.2f} "
                        "flagged as high forgotten-subscription risk."
                    ),
                )
            )

    for cb in sorted(category_budgets, key=lambda x: x.potential_savings, reverse=True)[:2]:
        if cb.potential_savings >= 5.0:
            actions.append(
                SavingsAction(
                    title=f"Trim {cb.category} spending by 15%",
                    estimated_monthly_savings=cb.potential_savings,
                    rationale=(
                        f"Current average is ${cb.current_monthly_avg:.2f}/mo; "
                        f"capping at ${cb.recommended_limit:.2f}/mo frees up ${cb.potential_savings:.2f}/mo."
                    ),
                )
            )

    debt_tip = _build_debt_tip(request.debts)

    return BudgetRecommendResponse(
        estimated_monthly_income=monthly_income,
        fixed_obligations=fixed_obligations,
        discretionary_target=discretionary_target,
        recommended_savings_target=recommended_savings,
        category_budgets=category_budgets,
        actions=actions,
        debt_strategy_tip=debt_tip,
    )

#Avalanche vs. Snowball debt payoff guidance.
def _build_debt_tip(debts: list[DebtItem]) -> str:
    active_debts = [d for d in debts if d.balance > 0]
    if not active_debts:
        return "No active debts provided. Direct surplus cash flow toward your emergency fund or savings goals."

    highest_apr = max(active_debts, key=lambda d: d.apr_pct)
    smallest_bal = min(active_debts, key=lambda d: d.balance)
    return (
        f"Avalanche method saves the most interest: pay minimums on all debts and put extra "
        f"payments toward '{highest_apr.name}' ({highest_apr.apr_pct:.1f}% APR, ${highest_apr.balance:.2f} balance). "
        f"For quick momentum instead, Snowball targets '{smallest_bal.name}' (${smallest_bal.balance:.2f}) first."
    )
