from datetime import date
import json
import re
from typing import Any

from app.llm.client import LLMClient
from app.ml.patterns import analyze_spending_patterns
from app.ml.planner import recommend_budget_and_savings
from app.ml.subscriptions import detect_subscriptions
from app.schemas import (
    AssistantChatRequest,
    AssistantChatResponse,
    BudgetRecommendRequest,
)

_DISCLAIMER = (
    "FinWise AI provides informational financial guidance only and does not "
    "replace certified professional financial advice."
)

_SYSTEM_PROMPT = (
    "You are FinWise AI, a helpful personal finance assistant. "
    "Answer the user's question using ONLY the verified financial summary JSON provided. "
    "Use the user's configured currency symbol consistently. "
    "Never invent numbers, transactions, budgets, subscriptions, debts, or goals not present in the context. "
    "If requested data is missing, state that clearly. Be concise, accurate, and actionable."
)

#answer_financial_question — grounds the LLM with verified JSON summaries from modules 1–4, with _build_deterministic_answer as fallback when no API key is set.
_CURRENCY_SYMBOLS = {
    "USD": "$",
    "INR": "₹",
    "EUR": "€",
    "GBP": "£",
}


def _monthly_sub_cost(sub: dict[str, Any]) -> float:
    amount = float(sub.get("amount") or 0.0)
    cycle = str(sub.get("billingCycle") or "monthly").lower()
    if cycle == "yearly":
        return round(amount / 12.0, 2)
    if cycle == "quarterly":
        return round(amount / 3.0, 2)
    if cycle == "weekly":
        return round(amount * 52.0 / 12.0, 2)
    if cycle == "biweekly":
        return round(amount * 26.0 / 12.0, 2)
    return round(amount, 2)


def _fmt_money(amount: float, currency: str) -> str:
    symbol = _CURRENCY_SYMBOLS.get(currency.upper(), f"{currency.upper()} ")
    val = round(float(amount or 0.0), 2)
    sign = "-" if val < 0 else ""
    abs_val = abs(val)
    if abs_val.is_integer() and abs_val >= 1000:
        return f"{sign}{symbol}{abs_val:,.0f}"
    return f"{sign}{symbol}{abs_val:,.2f}"


def _build_verified_snapshot(request: AssistantChatRequest) -> dict[str, Any]:
    extra = request.context or {}
    currency = str(extra.get("currency") or "").strip().upper()
    if not currency and request.transactions:
        currency = str(request.transactions[0].currency or "USD").strip().upper()
    if not currency:
        currency = "USD"

    current_period = str(extra.get("current_period") or date.today().strftime("%Y-%m")).strip()

    month_income = 0.0
    month_expenses = 0.0
    month_categories: dict[str, float] = {}
    all_categories: dict[str, float] = {}

    for tx in request.transactions:
        tx_month = tx.tx_date.strftime("%Y-%m")
        raw_cat = (tx.category or "Uncategorized").strip() or "Uncategorized"
        if tx.tx_type == "credit":
            if tx_month == current_period:
                month_income += float(tx.amount)
        else:
            all_categories[raw_cat] = round(all_categories.get(raw_cat, 0.0) + float(tx.amount), 2)
            if tx_month == current_period:
                month_expenses += float(tx.amount)
                month_categories[raw_cat] = round(
                    month_categories.get(raw_cat, 0.0) + float(tx.amount), 2
                )

    month_income = round(month_income, 2)
    month_expenses = round(month_expenses, 2)
    month_net = round(month_income - month_expenses, 2)
    month_savings_rate = (
        round(((month_income - month_expenses) / month_income) * 100.0, 1)
        if month_income > 0
        else 0.0
    )

    budgets = extra.get("budgets") or []
    stored_subscriptions = extra.get("subscriptions") or []
    debts_detail = extra.get("debts_detail") or []
    goals_detail = extra.get("goals_detail") or []

    return {
        "currency": currency,
        "current_period": current_period,
        "month_income": month_income,
        "month_expenses": month_expenses,
        "month_net": month_net,
        "month_savings_rate_pct": month_savings_rate,
        "month_categories": month_categories,
        "all_categories": all_categories,
        "budgets": budgets,
        "stored_subscriptions": stored_subscriptions,
        "debts_detail": debts_detail,
        "goals_detail": goals_detail,
    }


def answer_financial_question(request: AssistantChatRequest) -> AssistantChatResponse:
    """Answer user questions grounded in deterministic ML/analytics and database records."""
    user_question = (request.question or request.message or "").strip()
    if not user_question:
        user_question = "Summarize my current financial health and savings opportunities."

    subs = detect_subscriptions(request.transactions)
    patterns = analyze_spending_patterns(request.transactions)
    budget = recommend_budget_and_savings(
        BudgetRecommendRequest(
            transactions=request.transactions,
            monthly_income=request.monthly_income,
            debts=request.debts,
            goals=request.goals,
        )
    )
    snapshot = _build_verified_snapshot(request)

    context = {
        "currency": snapshot["currency"],
        "current_period": snapshot["current_period"],
        "current_month_summary": {
            "income": snapshot["month_income"],
            "expenses": snapshot["month_expenses"],
            "net_cashflow": snapshot["month_net"],
            "savings_rate_pct": snapshot["month_savings_rate_pct"],
            "spending_by_category": snapshot["month_categories"],
        },
        "budgets": snapshot["budgets"],
        "stored_subscriptions": snapshot["stored_subscriptions"],
        "detected_subscription_summary": subs.summary.model_dump(),
        "duplicate_subscriptions": [d.model_dump() for d in subs.duplicate_groups],
        "top_categories": [c.model_dump() for c in patterns.category_breakdown[:5]],
        "unusual_expenses": [u.model_dump(mode="json") for u in patterns.unusual_expenses[:3]],
        "average_monthly_spend": patterns.average_monthly_spend,
        "savings_rate_pct": patterns.savings_rate_pct,
        "budget_plan": {
            "estimated_monthly_income": budget.estimated_monthly_income,
            "fixed_obligations": budget.fixed_obligations,
            "recommended_savings_target": budget.recommended_savings_target,
            "top_actions": [a.model_dump() for a in budget.actions[:3]],
            "debt_strategy_tip": budget.debt_strategy_tip,
        },
        "debts": snapshot["debts_detail"] or [d.model_dump() for d in request.debts],
        "goals": snapshot["goals_detail"] or [g.model_dump() for g in request.goals],
    }

    llm = LLMClient()
    if llm.is_configured():
        try:
            user_prompt = (
                f"Verified Financial Summary:\n{json.dumps(context, indent=2)}\n\n"
                f"User Question: {user_question}"
            )
            answer = llm.generate_insight(_SYSTEM_PROMPT, user_prompt)
            if answer and answer.strip():
                return AssistantChatResponse(
                    answer=answer.strip(),
                    used_llm=True,
                    disclaimer=_DISCLAIMER,
                )
        except Exception:
            pass

    fallback = _build_deterministic_answer(user_question, request, snapshot, subs, patterns, budget)
    return AssistantChatResponse(
        answer=fallback,
        used_llm=False,
        disclaimer=_DISCLAIMER,
    )


def _match_category_variants(name: str, target_map: dict[str, float]) -> tuple[str | None, float]:
    needle = name.strip().lower()
    if not needle:
        return None, 0.0
    aliases = {needle}
    if needle.endswith("ies"):
        aliases.add(needle[:-3] + "y")
    elif needle.endswith("y"):
        aliases.add(needle[:-1] + "ies")
    elif needle.endswith("s"):
        aliases.add(needle[:-1])
    else:
        aliases.add(needle + "s")

    for cat, val in target_map.items():
        if cat.strip().lower() in aliases:
            return cat, float(val)
    for cat, val in target_map.items():
        if any(a in cat.strip().lower() or cat.strip().lower() in a for a in aliases):
            return cat, float(val)
    return None, 0.0


def _find_matching_budget(question_lower: str, budgets: list[dict[str, Any]], period: str) -> dict[str, Any] | None:
    if not budgets:
        return None
    period_budgets = [b for b in budgets if b.get("periodKey") == period] or budgets
    for b in period_budgets:
        cat = str(b.get("category") or "").strip().lower()
        if not cat:
            continue
        stem = cat[:-3] + "y" if cat.endswith("ies") else (cat[:-1] + "ies" if cat.endswith("y") else cat)
        if cat in question_lower or stem in question_lower or (cat.rstrip("s") and cat.rstrip("s") in question_lower):
            return b
    return None


def _build_deterministic_answer(
    user_question: str,
    request: AssistantChatRequest,
    snapshot: dict[str, Any],
    subs,
    patterns,
    budget,
) -> str:
    q = user_question.strip().lower()
    currency = snapshot["currency"]
    period = snapshot["current_period"]

    # 0. Conversational greetings, thanks, and help
    cleaned_q = re.sub(r"[^\w\s']", " ", q).strip()
    greeting_pattern = r"^(?:hi+|hlo+|helo+|hello+|hey+|hola|namaste|good morning|good afternoon|good evening|how are you|what'?s up|sup)(?:\s+(?:there|finwise|ai|assistant|bot))?$"
    if re.match(greeting_pattern, cleaned_q):
        return (
            "Hello! I'm **FinWise AI**, your personal finance assistant. How can I help you today?\n\n"
            "You can ask me about:\n"
            "- **Spending & Cashflow** (e.g., *\"Compare my income and expenses this month\"*)\n"
            "- **Subscriptions** (e.g., *\"Show my subscriptions\"* or *\"Any duplicate subscriptions?\"*)\n"
            "- **Budgets, Debts & Goals** (e.g., *\"What is my budget status?\"* or *\"How much do I owe?\"*)"
        )

    if re.match(r"^(?:thanks|thank you|thx|ty)(?:\s+so much)?$", cleaned_q):
        return "You're welcome! Let me know if you want to review your spending, subscriptions, budgets, or goals."

    if cleaned_q in {"help", "who are you", "what can you do"}:
        return (
            "I'm **FinWise AI**. I can analyze your transactions, detect recurring or duplicate subscriptions, "
            "track your budgets, debts, and savings goals, and summarize your monthly cashflow. Just ask!"
        )
    budgets = snapshot["budgets"]
    month_cats = snapshot["month_categories"]
    stored_subs = snapshot["stored_subscriptions"]

    # 10. What-if budget impact: "What happens to my grocery budget if I spend another 500?"
    if ("what happens" in q or "if i spend" in q or "another" in q or "extra" in q) and "budget" in q:
        matched_budget = _find_matching_budget(q, budgets, period)
        amt_match = re.search(r"(\d+(?:,\d{3})*(?:\.\d{1,2})?)", user_question)
        delta = float(amt_match.group(1).replace(",", "")) if amt_match else 0.0
        if not matched_budget:
            return (
                f"You do not have a matching budget configured for {period} yet. "
                "Create a budget on the Budgets & Goals page to simulate additional spending."
            )
        cat = matched_budget.get("category")
        limit_val = float(matched_budget.get("limit") or 0.0)
        spent_val = float(matched_budget.get("spent") or 0.0)
        projected_spent = round(spent_val + delta, 2)
        projected_rem = round(limit_val - projected_spent, 2)
        if projected_rem >= 0:
            return (
                f"Your **{cat}** budget ({period}) currently has **{_fmt_money(spent_val, currency)}** spent "
                f"out of **{_fmt_money(limit_val, currency)}**. Spending another **{_fmt_money(delta, currency)}** "
                f"brings total spent to **{_fmt_money(projected_spent, currency)}**, leaving "
                f"**{_fmt_money(projected_rem, currency)}** remaining."
            )
        return (
            f"Your **{cat}** budget ({period}) currently has **{_fmt_money(spent_val, currency)}** spent "
            f"out of **{_fmt_money(limit_val, currency)}**. Spending another **{_fmt_money(delta, currency)}** "
            f"would push spent to **{_fmt_money(projected_spent, currency)}**, exceeding your limit by "
            f"**{_fmt_money(abs(projected_rem), currency)}**."
        )

    # 2. Remaining in specific budget
    if "remaining" in q and "budget" in q:
        matched_budget = _find_matching_budget(q, budgets, period)
        if matched_budget:
            cat = matched_budget.get("category")
            limit_val = float(matched_budget.get("limit") or 0.0)
            spent_val = float(matched_budget.get("spent") or 0.0)
            rem_val = round(limit_val - spent_val, 2)
            if rem_val >= 0:
                return (
                    f"In your **{cat}** budget for {period}, you have **{_fmt_money(rem_val, currency)}** remaining "
                    f"(**{_fmt_money(spent_val, currency)}** spent out of **{_fmt_money(limit_val, currency)}**)."
                )
            return (
                f"Your **{cat}** budget for {period} is over limit by **{_fmt_money(abs(rem_val), currency)}** "
                f"(**{_fmt_money(spent_val, currency)}** spent vs **{_fmt_money(limit_val, currency)}** limit)."
            )
        if not budgets:
            return f"You do not have any budgets configured for {period} yet."
        lines = [
            f"- **{b.get('category')}:** {_fmt_money(float(b.get('limit') or 0) - float(b.get('spent') or 0), currency)} remaining "
            f"({_fmt_money(b.get('spent') or 0, currency)} / {_fmt_money(b.get('limit') or 0, currency)})"
            for b in budgets
        ]
        return f"I could not find a matching category budget for that query. Your configured budgets:\n\n" + "\n".join(lines)

    # 1. Spend on a specific category this month (e.g., groceries)
    if ("how much" in q or "spend" in q or "spent" in q) and (
        "grocer" in q or _find_matching_budget(q, budgets, period) is not None or any(c.lower() in q for c in month_cats)
    ):
        target_name = "groceries" if "grocer" in q else ""
        if not target_name:
            for c in month_cats:
                if c.lower() in q:
                    target_name = c
                    break
        if not target_name:
            mb = _find_matching_budget(q, budgets, period)
            if mb:
                target_name = str(mb.get("category") or "")

        matched_cat, spent_amt = _match_category_variants(target_name, month_cats)
        if matched_cat is None:
            return (
                f"You have **{_fmt_money(0.0, currency)}** in recorded **{target_name or 'matching'}** "
                f"expenses for {period}."
            )
        return (
            f"You spent **{_fmt_money(spent_amt, currency)}** on **{matched_cat}** in {period}."
        )

    # 3. Highest spending category
    if "highest" in q or "most" in q or "top categor" in q or "biggest" in q:
        source_cats = month_cats or snapshot["all_categories"]
        if not source_cats:
            return "You do not have any recorded expense transactions yet."
        sorted_cats = sorted(source_cats.items(), key=lambda x: x[1], reverse=True)
        top_cat, top_amt = sorted_cats[0]
        total_exp = sum(source_cats.values())
        share = round((top_amt / total_exp) * 100.0, 1) if total_exp > 0 else 0.0
        return (
            f"Your highest spending category is **{top_cat}** at **{_fmt_money(top_amt, currency)}** "
            f"({share}% of your **{_fmt_money(total_exp, currency)}** total expenses"
            f"{f' in {period}' if month_cats else ''})."
        )

    # 4. Practical ways to reduce expenses
    if "reduce" in q or "ways to save" in q or "cut" in q or "lower my expenses" in q:
        tips: list[str] = []
        active_or_flagged_subs = [
            s for s in stored_subs if str(s.get("status") or "").lower() != "cancelled"
        ]
        flagged_subs = [
            s for s in active_or_flagged_subs if str(s.get("status") or "").lower() in {"unused", "duplicate"}
        ]
        if flagged_subs:
            sub_save = round(sum(_monthly_sub_cost(s) for s in flagged_subs), 2)
            names = ", ".join(str(s.get("name")) for s in flagged_subs[:3])
            tips.append(
                f"Review or cancel flagged subscriptions ({names}) to save **{_fmt_money(sub_save, currency)}/mo**."
            )
        elif active_or_flagged_subs:
            sub_total = round(sum(_monthly_sub_cost(s) for s in active_or_flagged_subs), 2)
            tips.append(
                f"Audit your {len(active_or_flagged_subs)} active subscription(s) totaling **{_fmt_money(sub_total, currency)}/mo** for lower-tier or unused plans."
            )

        over_budgets = [
            b for b in budgets if float(b.get("spent") or 0) > float(b.get("limit") or 0)
        ]
        if over_budgets:
            b = over_budgets[0]
            over_amt = float(b.get("spent") or 0) - float(b.get("limit") or 0)
            tips.append(
                f"Bring **{b.get('category')}** back within its {_fmt_money(b.get('limit') or 0, currency)} limit (currently {_fmt_money(over_amt, currency)} over)."
            )

        source_cats = month_cats or snapshot["all_categories"]
        for cat, amt in sorted(source_cats.items(), key=lambda x: x[1], reverse=True):
            if len(tips) >= 3:
                break
            if amt > 0:
                save_10 = round(amt * 0.10, 2)
                tips.append(
                    f"Trim **{cat}** spending ({_fmt_money(amt, currency)}) by 10% to free up **{_fmt_money(save_10, currency)}/mo**."
                )

        while len(tips) < 3:
            if len(tips) == 0:
                tips.append("Log your daily expenses under matching budget categories so FinWise can pinpoint your largest cost drivers.")
            elif len(tips) == 1:
                tips.append("Set monthly limits on discretionary categories like Dining or Shopping on the Budgets & Goals page.")
            else:
                tips.append("Automate a fixed transfer toward savings or high-APR debt right after each paycheck.")

        return "**Three Practical Ways to Reduce Expenses**\n\n" + "\n".join(f"- {t}" for t in tips[:3])

    # 5. Goal monthly saving calculation
    if "goal" in q or "emergency fund" in q or "reach my" in q or "target" in q:
        goals = snapshot["goals_detail"] or [g.model_dump() for g in request.goals]
        if not goals:
            return "You do not have any financial goals configured yet."
        matched_goal = None
        for g in goals:
            gname = str(g.get("name") or "").lower()
            if gname and (gname in q or any(word in q for word in gname.split() if len(word) > 3)):
                matched_goal = g
                break
        if matched_goal is None:
            matched_goal = goals[0]

        gname = matched_goal.get("name")
        target = float(matched_goal.get("targetAmount") or matched_goal.get("target_amount") or 0)
        current = float(matched_goal.get("currentAmount") or matched_goal.get("current_amount") or 0)
        remaining = max(0.0, round(target - current, 2))
        if remaining <= 0:
            return f"Your **{gname}** goal is already 100% funded (**{_fmt_money(current, currency)}** / **{_fmt_money(target, currency)}**)."

        months = int(matched_goal.get("monthsRemaining") or matched_goal.get("target_months") or 12)
        months = max(1, months)
        needed_per_month = round(remaining / months, 2)
        target_date = matched_goal.get("targetDate")
        date_note = f" by **{target_date}** ({months} months remaining)" if target_date else f" over {months} months"
        return (
            f"For **{gname}**, you have **{_fmt_money(current, currency)}** saved toward a **{_fmt_money(target, currency)}** target "
            f"(**{_fmt_money(remaining, currency)}** remaining). To reach it{date_note}, you need to save about "
            f"**{_fmt_money(needed_per_month, currency)}/month**."
        )

    # 7. Subscriptions list
    if "subscription" in q or "recurring" in q:
        if not stored_subs and not subs.subscriptions:
            return "You do not have any subscriptions recorded or detected yet."
        if stored_subs:
            active = [s for s in stored_subs if str(s.get("status") or "").lower() != "cancelled"]
            cancelled = [s for s in stored_subs if str(s.get("status") or "").lower() == "cancelled"]
            monthly_total = round(sum(_monthly_sub_cost(s) for s in active), 2)
            bullets = [
                f"**{s.get('name')}** — {_fmt_money(s.get('amount') or 0, currency)} ({s.get('billingCycle') or 'monthly'}, status: {s.get('status')})"
                for s in stored_subs
            ]
            return (
                f"**Your Subscriptions ({len(active)} active, {len(cancelled)} cancelled — {_fmt_money(monthly_total, currency)}/mo active)**\n\n"
                + "\n".join(f"- {b}" for b in bullets)
            )
        bullets = [
            f"**{s.canonical_merchant}** — {_fmt_money(s.average_amount, currency)}/{s.cadence}"
            for s in subs.subscriptions
        ]
        return "**Detected Recurring Subscriptions**\n\n" + "\n".join(f"- {b}" for b in bullets)

    # 8. Debt balance
    if "debt" in q or "owe" in q or "loan" in q or "credit card" in q:
        debts = snapshot["debts_detail"] or [d.model_dump() for d in request.debts]
        if not debts:
            return "You currently have **0** debt accounts recorded."
        total_owed = round(sum(float(d.get("balance") or 0) for d in debts), 2)
        bullets = [
            f"**{d.get('name')}**: **{_fmt_money(d.get('balance') or 0, currency)}** remaining "
            f"({d.get('apr') or d.get('apr_pct') or 0}% APR, min {_fmt_money(d.get('minimumPayment') or d.get('minimum_payment') or 0, currency)}/mo)"
            for d in debts
        ]
        return (
            f"You owe **{_fmt_money(total_owed, currency)}** across {len(debts)} debt account(s):\n\n"
            + "\n".join(f"- {b}" for b in bullets)
        )

    # 9. Compare income and expenses this month
    if "compare" in q or ("income" in q and "expense" in q):
        return (
            f"**{period} Income vs. Expenses**\n\n"
            f"- **Income:** {_fmt_money(snapshot['month_income'], currency)}\n"
            f"- **Expenses:** {_fmt_money(snapshot['month_expenses'], currency)}\n"
            f"- **Net Cashflow:** {_fmt_money(snapshot['month_net'], currency)} "
            f"(**{snapshot['month_savings_rate_pct']}%** savings rate)"
        )

    # 6. Summarize financial situation (and general fallback)
    debts = snapshot["debts_detail"] or [d.model_dump() for d in request.debts]
    goals = snapshot["goals_detail"] or [g.model_dump() for g in request.goals]
    total_debt = round(sum(float(d.get("balance") or 0) for d in debts), 2)
    active_subs = [s for s in stored_subs if str(s.get("status") or "").lower() != "cancelled"]
    sub_spend = round(sum(_monthly_sub_cost(s) for s in active_subs), 2)

    lines = [
        f"**{period} Cashflow:** {_fmt_money(snapshot['month_income'], currency)} income vs {_fmt_money(snapshot['month_expenses'], currency)} expenses (net {_fmt_money(snapshot['month_net'], currency)}, {snapshot['month_savings_rate_pct']}% savings rate)",
        f"**Budgets:** {len(budgets)} configured for your account",
        f"**Active Subscriptions:** {len(active_subs)} plan(s) totaling {_fmt_money(sub_spend, currency)}",
        f"**Debts:** {len(debts)} account(s) totaling {_fmt_money(total_debt, currency)} remaining",
        f"**Savings Goals:** {len(goals)} active goal(s)",
    ]
    return "**Financial Summary**\n\n" + "\n".join(f"- {line}" for line in lines)
