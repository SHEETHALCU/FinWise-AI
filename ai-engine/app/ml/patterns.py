from collections import defaultdict
from statistics import mean, stdev

from app.ml.categorizer import predict_category
from app.schemas import (
    CategorySpend,
    MonthlySpend,
    SpendingAnalysisResponse,
    Transaction,
    UnusualExpense,
)


def analyze_spending_patterns(transactions: list[Transaction]) -> SpendingAnalysisResponse:
    """Analyze monthly trends, category shares, and unusual expense outliers."""
    if not transactions:
        return SpendingAnalysisResponse(
            monthly_trends=[],
            category_breakdown=[],
            unusual_expenses=[],
            average_monthly_spend=0.0,
            savings_rate_pct=0.0,
        )

    monthly_income: dict[str, float] = defaultdict(float)
    monthly_expense: dict[str, float] = defaultdict(float)
    category_totals: dict[str, float] = defaultdict(float)
    category_counts: dict[str, int] = defaultdict(int)
    debits_with_cat: list[tuple[Transaction, str]] = []

    for tx in transactions:
        month_key = tx.tx_date.strftime("%Y-%m")
        if tx.tx_type == "credit":
            monthly_income[month_key] += tx.amount
            continue

        cat, _ = predict_category(tx)
        monthly_expense[month_key] += tx.amount
        category_totals[cat] += tx.amount
        category_counts[cat] += 1
        debits_with_cat.append((tx, cat))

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

    unusual_expenses = _detect_unusual_expenses(debits_with_cat)

    avg_monthly_spend = (
        round(total_expenses / len(all_months), 2) if all_months else 0.0
    )
    total_income = sum(monthly_income.values())
    savings_rate_pct = (
        round(((total_income - total_expenses) / total_income) * 100.0, 2)
        if total_income > 0
        else 0.0
    )

    return SpendingAnalysisResponse(
        monthly_trends=monthly_trends,
        category_breakdown=category_breakdown,
        unusual_expenses=unusual_expenses,
        average_monthly_spend=avg_monthly_spend,
        savings_rate_pct=savings_rate_pct,
    )


def _detect_unusual_expenses(
    debits_with_cat: list[tuple[Transaction, str]]
) -> list[UnusualExpense]:
    """Flag outlier expenses using category-level Z-scores with global fallback."""
    if len(debits_with_cat) < 3:
        return []

    by_cat: dict[str, list[Transaction]] = defaultdict(list)
    for tx, cat in debits_with_cat:
        by_cat[cat].append(tx)

    all_amounts = [tx.amount for tx, _ in debits_with_cat]
    global_mean = mean(all_amounts)
    global_std = stdev(all_amounts) if len(all_amounts) > 1 else 0.0

    anomalies: list[UnusualExpense] = []
    for cat, txs in by_cat.items():
        if len(txs) >= 3:
            amounts = [t.amount for t in txs]
            cat_mean = mean(amounts)
            cat_std = stdev(amounts)
            if cat_std > 0:
                for tx in txs:
                    z = (tx.amount - cat_mean) / cat_std
                    if z >= 2.0:
                        anomalies.append(
                            UnusualExpense(
                                transaction_id=tx.transaction_id,
                                tx_date=tx.tx_date,
                                merchant_name=tx.merchant_name,
                                category=cat,
                                amount=tx.amount,
                                z_score=round(z, 2),
                                reason=f"Significantly higher than usual {cat} spend (avg ${cat_mean:.2f}).",
                            )
                        )
                continue

        if global_std > 0:
            for tx in txs:
                z = (tx.amount - global_mean) / global_std
                if z >= 2.2:
                    anomalies.append(
                        UnusualExpense(
                            transaction_id=tx.transaction_id,
                            tx_date=tx.tx_date,
                            merchant_name=tx.merchant_name,
                            category=cat,
                            amount=tx.amount,
                            z_score=round(z, 2),
                            reason=f"Unusually large charge compared to overall spend (avg ${global_mean:.2f}).",
                        )
                    )

    return sorted(anomalies, key=lambda a: a.z_score, reverse=True)
