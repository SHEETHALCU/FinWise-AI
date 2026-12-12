import json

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
    "Never invent numbers or transactions not present in the context. "
    "Be concise, actionable, and encouraging."
)

#answer_financial_question — grounds the LLM with verified JSON summaries from modules 1–4, with _build_deterministic_answer as fallback when no API key is set.
def answer_financial_question(request: AssistantChatRequest) -> AssistantChatResponse:
    """Answer user questions grounded in deterministic ML/analytics outputs."""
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

    context = {
        "subscription_summary": subs.summary.model_dump(),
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
        "goals": [g.model_dump() for g in request.goals],
        "extra_context": request.context or {},
    }

    llm = LLMClient()
    if llm.is_configured():
        user_prompt = (
            f"Verified Financial Summary:\n{json.dumps(context, indent=2)}\n\n"
            f"User Question: {user_question}"
        )
        answer = llm.generate_insight(_SYSTEM_PROMPT, user_prompt)
        return AssistantChatResponse(
            answer=answer.strip(),
            used_llm=True,
            disclaimer=_DISCLAIMER,
        )

    fallback = _build_deterministic_answer(subs, patterns, budget)
    return AssistantChatResponse(
        answer=fallback,
        used_llm=False,
        disclaimer=_DISCLAIMER,
    )


def _build_deterministic_answer(subs, patterns, budget) -> str:
    parts = [
        f"You have {subs.summary.total_subscriptions} detected recurring subscriptions "
        f"(~${subs.summary.estimated_monthly_spend:.2f}/mo) and "
        f"{subs.summary.duplicate_group_count} duplicate subscription group(s).",
        f"Your average monthly spend is ${patterns.average_monthly_spend:.2f} "
        f"with a {patterns.savings_rate_pct:.1f}% savings rate.",
        f"Recommended monthly savings target: ${budget.recommended_savings_target:.2f}.",
    ]
    if budget.actions:
        top = budget.actions[0]
        parts.append(
            f"Top savings action: {top.title} (~${top.estimated_monthly_savings:.2f}/mo)."
        )
    parts.append(budget.debt_strategy_tip)
    parts.append("(Set GEMINI_API_KEY in .env for conversational LLM answers.)")
    return " ".join(parts)
