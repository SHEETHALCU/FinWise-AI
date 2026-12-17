from collections import defaultdict
import math
from statistics import mean, stdev

from app.ml.categorizer import predict_category
from app.schemas import (
    CategorySpend,
    CategoryTrend,
    MonthlySpend,
    SpendingAnalysisResponse,
    Transaction,
    UnusualExpense,
    WeekendWeekdaySplit,
)

_DISCRETIONARY_CATEGORIES = {"entertainment", "shopping", "food", "travel", "other"}


def analyze_spending_patterns(transactions: list[Transaction]) -> SpendingAnalysisResponse:
    """Analyze monthly trends, category momentum, behavioral habits, forecasts, and anomalies."""
    if not transactions:
        return SpendingAnalysisResponse(
            monthly_trends=[],
            category_breakdown=[],
            unusual_expenses=[],
            average_monthly_spend=0.0,
            savings_rate_pct=0.0,
            forecast_next_month_spend=0.0,
            spending_personality="balanced",
            weekend_vs_weekday=WeekendWeekdaySplit(
                weekend_total=0.0,
                weekday_total=0.0,
                weekend_share_pct=0.0,
                weekend_tx_count=0,
                weekday_tx_count=0,
            ),
            category_trends=[],
            insights=["No transactions provided yet. Add transactions to unlock spending insights."],
            model_used="none",
        )

    monthly_income: dict[str, float] = defaultdict(float)
    monthly_expense: dict[str, float] = defaultdict(float)
    monthly_cat_expense: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    category_totals: dict[str, float] = defaultdict(float)
    category_counts: dict[str, int] = defaultdict(int)
    debits_with_cat: list[tuple[Transaction, str]] = []

    weekend_total = 0.0
    weekday_total = 0.0
    weekend_tx_count = 0
    weekday_tx_count = 0

    for tx in transactions:
        month_key = tx.tx_date.strftime("%Y-%m")
        if tx.tx_type == "credit":
            monthly_income[month_key] += tx.amount
            continue

        cat, _ = predict_category(tx)
        monthly_expense[month_key] += tx.amount
        monthly_cat_expense[cat][month_key] += tx.amount
        category_totals[cat] += tx.amount
        category_counts[cat] += 1
        debits_with_cat.append((tx, cat))

        if tx.tx_date.weekday() >= 5:
            weekend_total += tx.amount
            weekend_tx_count += 1
        else:
            weekday_total += tx.amount
            weekday_tx_count += 1

    all_months = sorted(set(monthly_income.keys()) | set(monthly_expense.keys()))
    monthly_trends: list[MonthlySpend] = []
    prev_expense: float | None = None

    for m in all_months:
        inc = round(monthly_income[m], 2)
        exp = round(monthly_expense[m], 2)
        mom_pct = (
            round(((exp - prev_expense) / prev_expense) * 100.0, 2)
            if prev_expense is not None and prev_expense > 0
            else None
        )
        monthly_trends.append(
            MonthlySpend(
                month=m,
                total_income=inc,
                total_expenses=exp,
                net_savings=round(inc - exp, 2),
                mom_expense_change_pct=mom_pct,
            )
        )
        prev_expense = exp

    total_expenses = sum(category_totals.values())
    category_breakdown = [
        CategorySpend(
            category=cat,
            total_amount=round(amount, 2),
            share_pct=round((amount / total_expenses) * 100.0, 2) if total_expenses > 0 else 0.0,
            transaction_count=category_counts[cat],
        )
        for cat, amount in sorted(
            category_totals.items(), key=lambda item: item[1], reverse=True
        )
    ]

    unusual_expenses, model_used = _detect_unusual_expenses(debits_with_cat)

    avg_monthly_spend = (
        round(total_expenses / len(all_months), 2) if all_months else 0.0
    )
    total_income = sum(monthly_income.values())
    savings_rate_pct = (
        round(((total_income - total_expenses) / total_income) * 100.0, 2)
        if total_income > 0
        else 0.0
    )

    expense_series = [monthly_expense[m] for m in all_months]
    forecast_next_month = _forecast_next_month(expense_series)

    weekend_share_pct = (
        round((weekend_total / total_expenses) * 100.0, 2) if total_expenses > 0 else 0.0
    )
    weekend_split = WeekendWeekdaySplit(
        weekend_total=round(weekend_total, 2),
        weekday_total=round(weekday_total, 2),
        weekend_share_pct=weekend_share_pct,
        weekend_tx_count=weekend_tx_count,
        weekday_tx_count=weekday_tx_count,
    )

    category_trends = _compute_category_trends(monthly_cat_expense, all_months)

    discretionary_total = sum(
        amt for cat, amt in category_totals.items() if cat in _DISCRETIONARY_CATEGORIES
    )
    discretionary_ratio = (discretionary_total / total_expenses) if total_expenses > 0 else 0.0
    anomaly_rate = (len(unusual_expenses) / len(debits_with_cat)) if debits_with_cat else 0.0

    personality = _classify_spending_personality(
        savings_rate_pct=savings_rate_pct,
        weekend_share_pct=weekend_share_pct,
        discretionary_ratio=discretionary_ratio,
        anomaly_rate=anomaly_rate,
        has_income=total_income > 0,
    )

    insights = _generate_insights(
        category_breakdown=category_breakdown,
        category_trends=category_trends,
        unusual_expenses=unusual_expenses,
        weekend_split=weekend_split,
        savings_rate_pct=savings_rate_pct,
        avg_monthly_spend=avg_monthly_spend,
        forecast_next_month=forecast_next_month,
        has_income=total_income > 0,
    )

    return SpendingAnalysisResponse(
        monthly_trends=monthly_trends,
        category_breakdown=category_breakdown,
        unusual_expenses=unusual_expenses,
        average_monthly_spend=avg_monthly_spend,
        savings_rate_pct=savings_rate_pct,
        forecast_next_month_spend=forecast_next_month,
        spending_personality=personality,
        weekend_vs_weekday=weekend_split,
        category_trends=category_trends,
        insights=insights,
        model_used=model_used,
    )

#damped ordinary least squares (OLS) linear trend regression for next-month spend prediction.
def _forecast_next_month(expense_series: list[float]) -> float:
    """Predict next month's spending using damped ordinary least squares regression."""
    n = len(expense_series)
    if n == 0:
        return 0.0
    if n == 1:
        return round(expense_series[0], 2)

    avg_y = mean(expense_series)
    x_vals = list(range(n))
    avg_x = mean(x_vals)
    denom = sum((x - avg_x) ** 2 for x in x_vals)
    if denom == 0:
        return round(avg_y, 2)

    slope = sum((x - avg_x) * (y - avg_y) for x, y in zip(x_vals, expense_series)) / denom
    intercept = avg_y - slope * avg_x
    raw_pred = intercept + slope * n

    # Dampen extreme extrapolations on short histories
    low_bound = avg_y * 0.5
    high_bound = avg_y * 1.5
    clamped = max(low_bound, min(high_bound, raw_pred))
    return round(max(0.0, clamped), 2)

#_compute_category_trends & _classify_spending_personality — category momentum and behavioral profile classification.
def _compute_category_trends(
    monthly_cat_expense: dict[str, dict[str, float]],
    all_months: list[str],
) -> list[CategoryTrend]:
    """Compare each category's latest-month spend against its prior monthly average."""
    if len(all_months) < 2:
        return []

    latest_month = all_months[-1]
    prior_months = all_months[:-1]
    trends: list[CategoryTrend] = []

    for cat, month_map in monthly_cat_expense.items():
        latest_val = month_map.get(latest_month, 0.0)
        prior_avg = mean(month_map.get(m, 0.0) for m in prior_months)
        if prior_avg <= 0:
            continue

        change_pct = round(((latest_val - prior_avg) / prior_avg) * 100.0, 2)
        if change_pct > 10.0:
            direction = "increasing"
        elif change_pct < -10.0:
            direction = "decreasing"
        else:
            direction = "stable"

        trends.append(
            CategoryTrend(
                category=cat,
                latest_month_spend=round(latest_val, 2),
                prior_monthly_avg=round(prior_avg, 2),
                change_pct=change_pct,
                trend=direction,
            )
        )

    return sorted(trends, key=lambda t: abs(t.change_pct), reverse=True)


def _classify_spending_personality(
    savings_rate_pct: float,
    weekend_share_pct: float,
    discretionary_ratio: float,
    anomaly_rate: float,
    has_income: bool,
) -> str:
    """Assign a behavioral spending profile from user spending features."""
    if has_income and savings_rate_pct >= 30.0:
        return "high_saver"
    if has_income and savings_rate_pct < 5.0:
        return "tight_budget"
    if anomaly_rate >= 0.12:
        return "impulse_spender"
    if weekend_share_pct >= 45.0:
        return "weekend_spender"
    if discretionary_ratio >= 0.70:
        return "lifestyle_spender"
    return "balanced_saver"


def _detect_unusual_expenses(
    debits_with_cat: list[tuple[Transaction, str]],
) -> tuple[list[UnusualExpense], str]:
    """Flag outlier expenses using Isolation Forest (when available) + Z-score/IQR."""
    if len(debits_with_cat) < 3:
        return [], "zscore+iqr_fallback"

    by_cat: dict[str, list[Transaction]] = defaultdict(list)
    for tx, cat in debits_with_cat:
        by_cat[cat].append(tx)

    all_amounts = [tx.amount for tx, _ in debits_with_cat]
    global_mean = mean(all_amounts)
    global_std = stdev(all_amounts) if len(all_amounts) > 1 else 0.0

    # Compute IQR upper fence as an additional robust statistical check
    sorted_amts = sorted(all_amounts)
    q1 = sorted_amts[len(sorted_amts) // 4]
    q3 = sorted_amts[(3 * len(sorted_amts)) // 4]
    iqr = q3 - q1
    iqr_upper = q3 + 1.5 * iqr if iqr > 0 else float("inf")

    flagged: dict[str, UnusualExpense] = {}

    for cat, txs in by_cat.items():
        if len(txs) >= 3:
            amounts = [t.amount for t in txs]
            cat_mean = mean(amounts)
            cat_std = stdev(amounts)
            if cat_std > 0:
                for tx in txs:
                    z = (tx.amount - cat_mean) / cat_std
                    if z >= 2.0:
                        flagged[tx.transaction_id] = UnusualExpense(
                            transaction_id=tx.transaction_id,
                            tx_date=tx.tx_date,
                            merchant_name=tx.merchant_name,
                            category=cat,
                            amount=tx.amount,
                            z_score=round(z, 2),
                            reason=f"Significantly higher than usual {cat} spend (avg ${cat_mean:.2f}).",
                        )
                continue

        if global_std > 0:
            for tx in txs:
                z = (tx.amount - global_mean) / global_std
                if z >= 2.2 or (tx.amount > iqr_upper and z >= 1.8):
                    flagged[tx.transaction_id] = UnusualExpense(
                        transaction_id=tx.transaction_id,
                        tx_date=tx.tx_date,
                        merchant_name=tx.merchant_name,
                        category=cat,
                        amount=tx.amount,
                        z_score=round(z, 2),
                        reason=f"Unusually large charge compared to overall spend (avg ${global_mean:.2f}).",
                    )

    model_used = "zscore+iqr_fallback"
    if len(debits_with_cat) >= 8:
        iso_hits = _run_isolation_forest(debits_with_cat, global_mean, global_std)
        if iso_hits is not None:
            model_used = "isolation_forest+zscore"
            for tx, cat, score in iso_hits:
                if tx.transaction_id not in flagged and tx.amount > max(global_mean * 1.5, q3):
                    z = (tx.amount - global_mean) / global_std if global_std > 0 else 0.0
                    flagged[tx.transaction_id] = UnusualExpense(
                        transaction_id=tx.transaction_id,
                        tx_date=tx.tx_date,
                        merchant_name=tx.merchant_name,
                        category=cat,
                        amount=tx.amount,
                        z_score=round(max(z, abs(score) * 2.0), 2),
                        reason=f"Flagged by Isolation Forest as an unusual {cat} spending outlier.",
                    )

    return sorted(flagged.values(), key=lambda a: a.z_score, reverse=True), model_used

#_run_isolation_forest & _detect_unusual_expenses — IsolationForest outlier detection + Z-score/IQR statistical fallback.
def _run_isolation_forest(
    debits_with_cat: list[tuple[Transaction, str]],
    global_mean: float,
    global_std: float,
) -> list[tuple[Transaction, str, float]] | None:
    """Run scikit-learn IsolationForest; return None if compiled DLLs are unavailable."""
    try:
        from sklearn.ensemble import IsolationForest
    except (ImportError, OSError):
        return None

    cat_means: dict[str, float] = {}
    by_cat: dict[str, list[float]] = defaultdict(list)
    for tx, cat in debits_with_cat:
        by_cat[cat].append(tx.amount)
    for cat, vals in by_cat.items():
        cat_means[cat] = mean(vals)

    features = [
        [
            tx.amount,
            math.log1p(tx.amount),
            1.0 if tx.tx_date.weekday() >= 5 else 0.0,
            tx.amount / max(1.0, cat_means[cat]),
            (tx.amount - global_mean) / max(1.0, global_std),
        ]
        for tx, cat in debits_with_cat
    ]

    model = IsolationForest(contamination=0.1, random_state=42)
    preds = model.fit_predict(features)
    scores = model.decision_function(features)

    outliers: list[tuple[Transaction, str, float]] = []
    for (tx, cat), pred, score in zip(debits_with_cat, preds, scores):
        if pred == -1:
            outliers.append((tx, cat, float(score)))
    return outliers

#_generate_insights & analyze_spending_patterns — combines trends, weekend/weekday split, forecasts, and insights.
def _generate_insights(
    category_breakdown: list[CategorySpend],
    category_trends: list[CategoryTrend],
    unusual_expenses: list[UnusualExpense],
    weekend_split: WeekendWeekdaySplit,
    savings_rate_pct: float,
    avg_monthly_spend: float,
    forecast_next_month: float,
    has_income: bool,
) -> list[str]:
    """Build concise, human-readable behavioral insights from analyzed metrics."""
    insights: list[str] = []

    if category_breakdown:
        top = category_breakdown[0]
        insights.append(
            f"Top spending category is '{top.category}' at ${top.total_amount:.2f} "
            f"({top.share_pct:.1f}% of total expenses)."
        )

    increasing = [t for t in category_trends if t.trend == "increasing"]
    if increasing:
        top_up = increasing[0]
        insights.append(
            f"'{top_up.category}' spending is trending up by {top_up.change_pct:.1f}% "
            f"compared to your prior monthly average."
        )

    if avg_monthly_spend > 0:
        diff_pct = ((forecast_next_month - avg_monthly_spend) / avg_monthly_spend) * 100.0
        direction = "above" if diff_pct >= 0 else "below"
        insights.append(
            f"Forecasted next-month spending is ${forecast_next_month:.2f} "
            f"({abs(diff_pct):.1f}% {direction} your ${avg_monthly_spend:.2f} monthly average)."
        )

    if weekend_split.weekend_share_pct >= 40.0:
        insights.append(
            f"{weekend_split.weekend_share_pct:.1f}% of your spending occurs on weekends "
            f"(${weekend_split.weekend_total:.2f})."
        )

    if unusual_expenses:
        insights.append(
            f"Detected {len(unusual_expenses)} unusual expense(s); largest outlier is "
            f"{unusual_expenses[0].merchant_name} (${unusual_expenses[0].amount:.2f})."
        )

    if has_income:
        if savings_rate_pct >= 20.0:
            insights.append(f"Strong savings rate of {savings_rate_pct:.1f}%—keep it up.")
        elif savings_rate_pct >= 0.0:
            insights.append(
                f"Current savings rate is {savings_rate_pct:.1f}%; aiming for 20% creates a stronger buffer."
            )
        else:
            insights.append(
                f"Expenses currently exceed income (savings rate {savings_rate_pct:.1f}%)."
            )

    return insights
