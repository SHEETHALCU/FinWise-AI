from fastapi import FastAPI

from app.llm.assistant import answer_financial_question
from app.ml.categorizer import categorize_transactions
from app.ml.patterns import analyze_spending_patterns
from app.ml.planner import recommend_budget_and_savings
from app.ml.subscriptions import detect_subscriptions
from app.schemas import (
    AssistantChatRequest,
    AssistantChatResponse,
    BudgetRecommendRequest,
    BudgetRecommendResponse,
    CategorizeRequest,
    CategorizeResponse,
    HealthResponse,
    SpendingAnalysisRequest,
    SpendingAnalysisResponse,
    SubscriptionDetectRequest,
    SubscriptionDetectResponse,
)

app = FastAPI(
    title="FinWise AI - ML Service",
    description=(
        "AI/ML microservice for subscription detection, expense categorization, "
        "spending pattern analysis, budget recommendations, and AI financial assistant."
    ),
    version="0.2.0",
)


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Check whether the FinWise AI service is running."""
    return HealthResponse(status="ok", service="finwise-ai-ml", version="0.2.0")


@app.post("/api/v1/subscriptions/detect", response_model=SubscriptionDetectResponse)
@app.post("/v1/subscriptions/analyze", response_model=SubscriptionDetectResponse)
def detect_user_subscriptions(
    payload: SubscriptionDetectRequest,
) -> SubscriptionDetectResponse:
    """Feature 1: Detect recurring, forgotten-risk, and duplicate subscriptions."""
    return detect_subscriptions(payload.transactions)


@app.post("/api/v1/transactions/categorize", response_model=CategorizeResponse)
def categorize_user_transactions(
    payload: CategorizeRequest,
) -> CategorizeResponse:
    """Feature 2: Automatically classify transactions into spending categories."""
    return categorize_transactions(payload.transactions)


@app.post("/api/v1/spending/analyze", response_model=SpendingAnalysisResponse)
@app.post("/v1/spending/analyze", response_model=SpendingAnalysisResponse)
def analyze_user_spending(
    payload: SpendingAnalysisRequest,
) -> SpendingAnalysisResponse:
    """Feature 3: Analyze monthly trends, category breakdown, and unusual expenses."""
    return analyze_spending_patterns(payload.transactions)


@app.post("/api/v1/budget/recommend", response_model=BudgetRecommendResponse)
def recommend_user_budget(
    payload: BudgetRecommendRequest,
) -> BudgetRecommendResponse:
    """Feature 4: Suggest realistic budgets, savings actions, and debt strategy."""
    return recommend_budget_and_savings(payload)


@app.post("/api/v1/assistant/chat", response_model=AssistantChatResponse)
@app.post("/v1/assistant/chat", response_model=AssistantChatResponse)
def chat_with_assistant(
    payload: AssistantChatRequest,
) -> AssistantChatResponse:
    """Feature 5: Grounded AI Financial Assistant for user questions."""
    return answer_financial_question(payload)
