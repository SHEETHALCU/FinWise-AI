from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field


class Transaction(BaseModel):
    """Normalized bank or wallet transaction record."""

    transaction_id: str
    tx_date: date
    amount: float = Field(gt=0, description="Positive transaction amount")
    currency: str = "USD"
    merchant_name: str
    description: str = ""
    tx_type: Literal["debit", "credit"] = "debit"
    category: Optional[str] = None


# --- Feature 1: Subscription Detection ---


class SubscriptionDetectRequest(BaseModel):
    """Request payload for recurring and duplicate subscription analysis."""

    userId: Optional[str] = None
    transactions: list[Transaction]


class DetectedSubscription(BaseModel):
    """A single recurring subscription identified from transaction history."""

    canonical_merchant: str
    service_category: str
    cadence: Literal["weekly", "biweekly", "monthly", "quarterly", "yearly"]
    average_amount: float
    annualized_cost: float
    occurrences: int
    last_charged_date: date
    next_renewal_date: date
    confidence: float = Field(ge=0.0, le=1.0)
    forgotten_risk: Literal["low", "medium", "high"]
    matched_merchants: list[str]


class DuplicateSubscriptionGroup(BaseModel):
    """Group of active subscriptions that provide overlapping functionality."""

    service_category: str
    merchants: list[str]
    combined_monthly_cost: float
    potential_monthly_savings: float


class SubscriptionSummary(BaseModel):
    """High-level summary of detected subscription spending."""

    total_subscriptions: int
    estimated_monthly_spend: float
    estimated_annual_spend: float
    duplicate_group_count: int
    high_forgotten_risk_count: int


class SubscriptionDetectResponse(BaseModel):
    """Response payload for subscription and duplicate detection."""

    subscriptions: list[DetectedSubscription]
    duplicate_groups: list[DuplicateSubscriptionGroup]
    summary: SubscriptionSummary


# --- Feature 2: Expense Categorization ---


class CategorizeRequest(BaseModel):
    """Request payload for automatic expense categorization."""

    transactions: list[Transaction]


class CategorizedTransaction(BaseModel):
    """Transaction enriched with predicted category and confidence."""

    transaction_id: str
    merchant_name: str
    description: str
    amount: float
    tx_type: Literal["debit", "credit"]
    predicted_category: str
    confidence: float = Field(ge=0.0, le=1.0)


class CategorizeResponse(BaseModel):
    """Response payload for categorized transactions."""

    transactions: list[CategorizedTransaction]
    category_counts: dict[str, int]


# --- Feature 3: Spending Pattern Analysis ---


class SpendingAnalysisRequest(BaseModel):
    """Request payload for spending pattern and anomaly analysis."""

    transactions: list[Transaction]


class MonthlySpend(BaseModel):
    """Monthly income, expense, and net savings summary."""

    month: str
    total_income: float
    total_expenses: float
    net_savings: float
    mom_expense_change_pct: Optional[float] = None


class CategorySpend(BaseModel):
    """Aggregated spending for a single category."""

    category: str
    total_amount: float
    share_pct: float
    transaction_count: int


class UnusualExpense(BaseModel):
    """Transaction flagged as an unusual spending outlier."""

    transaction_id: str
    tx_date: date
    merchant_name: str
    category: str
    amount: float
    z_score: float
    reason: str


class WeekendWeekdaySplit(BaseModel):
    """Comparison of weekend (Sat-Sun) vs weekday (Mon-Fri) spending."""

    weekend_total: float
    weekday_total: float
    weekend_share_pct: float
    weekend_tx_count: int
    weekday_tx_count: int


class CategoryTrend(BaseModel):
    """Trend direction for a spending category across recent months."""

    category: str
    latest_month_spend: float
    prior_monthly_avg: float
    change_pct: float
    trend: Literal["increasing", "decreasing", "stable"]


class SpendingAnalysisResponse(BaseModel):
    """Response payload for spending trends, behavioral insights, and anomalies."""

    monthly_trends: list[MonthlySpend]
    category_breakdown: list[CategorySpend]
    unusual_expenses: list[UnusualExpense]
    average_monthly_spend: float
    savings_rate_pct: float
    forecast_next_month_spend: float = 0.0
    spending_personality: str = "balanced"
    weekend_vs_weekday: Optional[WeekendWeekdaySplit] = None
    category_trends: list[CategoryTrend] = []
    insights: list[str] = []
    model_used: str = "zscore+iqr_fallback"


# --- Feature 4: Budget & Savings Recommendations ---


class DebtItem(BaseModel):
    """User debt account used for payoff and budget planning."""

    name: str
    balance: float = Field(ge=0)
    apr_pct: float = Field(ge=0)
    minimum_payment: float = Field(ge=0)


class SavingsGoal(BaseModel):
    """User savings target."""

    name: str
    target_amount: float = Field(ge=0)
    current_amount: float = Field(ge=0, default=0.0)
    target_months: int = Field(gt=0, default=12)


class BudgetRecommendRequest(BaseModel):
    """Request payload for personalized budget and savings recommendations."""

    transactions: list[Transaction]
    monthly_income: Optional[float] = Field(default=None, ge=0)
    debts: list[DebtItem] = []
    goals: list[SavingsGoal] = []


class CategoryBudget(BaseModel):
    """Recommended monthly spending cap for a category."""

    category: str
    current_monthly_avg: float
    recommended_limit: float
    potential_savings: float


class SavingsAction(BaseModel):
    """Actionable recommendation to reduce unnecessary spending."""

    title: str
    estimated_monthly_savings: float
    rationale: str


class BudgetRecommendResponse(BaseModel):
    """Personalized budget plan and savings actions."""

    estimated_monthly_income: float
    fixed_obligations: float
    discretionary_target: float
    recommended_savings_target: float
    category_budgets: list[CategoryBudget]
    actions: list[SavingsAction]
    debt_strategy_tip: str


# --- Feature 5: AI Financial Assistant ---


class AssistantChatRequest(BaseModel):
    """Request payload for the grounded AI Financial Assistant."""

    userId: Optional[str] = None
    question: Optional[str] = None
    message: Optional[str] = None
    context: Optional[dict] = None
    transactions: list[Transaction] = []
    monthly_income: Optional[float] = Field(default=None, ge=0)
    debts: list[DebtItem] = []
    goals: list[SavingsGoal] = []


class AssistantChatResponse(BaseModel):
    """Response payload from the AI Financial Assistant."""

    answer: str
    used_llm: bool
    disclaimer: str


class HealthResponse(BaseModel):
    """API health check response."""

    status: str
    service: str
    version: str
