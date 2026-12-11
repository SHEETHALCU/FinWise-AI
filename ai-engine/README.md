# FinWise AI – AI Engine (Member 3)

**Stack:** Python, FastAPI, Pandas, NumPy, Scikit-learn, RapidFuzz, Google Gemini API  
**Branch:** `feature/ai-engine`

## Purpose

AI/ML microservice for subscription pattern detection, expense categorization, spending analytics, budgeting recommendations, and a grounded AI financial assistant (server-side).

## Before you start

1. [docs/project-architecture.md](../docs/project-architecture.md) (§2.3)
2. [docs/integration-guide.md](../docs/integration-guide.md) – AI route contracts

## Where AI/ML Is Applied

1. **Subscription Detection** — [app/ml/subscriptions.py](app/ml/subscriptions.py)
   - **Technique:** Regex merchant normalization + fuzzy string clustering (`rapidfuzz` `token_sort_ratio`), cadence interval & amount-variance recurrence detection, forgotten-risk scoring, and service-category keyword classification for duplicate detection.
   - **Endpoints:** `POST /v1/subscriptions/analyze` (alias: `POST /api/v1/subscriptions/detect`)
2. **Expense Categorization** — [app/ml/categorizer.py](app/ml/categorizer.py)
   - **Technique:** Supervised NLP classification (`scikit-learn` `TfidfVectorizer` + `LogisticRegression`) classifying transactions into `food`, `shopping`, `travel`, `entertainment`, `bills`, `healthcare`, `income`, and `other`.
   - **Endpoint:** `POST /api/v1/transactions/categorize`
3. **Spending Pattern Analysis** — [app/ml/patterns.py](app/ml/patterns.py)
   - **Technique:** Time-series monthly aggregation (income, expenses, net savings, month-over-month deltas), category share breakdown, and statistical Z-score anomaly detection (per-category with global fallback) to flag unusual expenses.
   - **Endpoint:** `POST /api/v1/spending/analyze`
4. **Budget & Savings Recommendations** — [app/ml/planner.py](app/ml/planner.py)
   - **Technique:** Personalized budget allocation combining detected fixed obligations, goal-aware savings targets, discretionary category caps, duplicate/forgotten-subscription savings actions, and Avalanche/Snowball debt payoff guidance.
   - **Endpoint:** `POST /api/v1/budget/recommend`
5. **AI Financial Assistant** — [app/llm/assistant.py](app/llm/assistant.py) & [app/llm/client.py](app/llm/client.py)
   - **Technique:** Grounded LLM Q&A (`google-genai` / Gemini) fed with deterministic JSON summaries from modules 1–4 (with a deterministic fallback when `GEMINI_API_KEY` is not configured).
   - **Endpoints:** `POST /v1/assistant/chat` (alias: `POST /api/v1/assistant/chat`)

## Setup

```bash
cd ai-engine
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run tests:

```bash
pytest
```

## Deliverable checklist

- [x] `POST /v1/subscriptions/analyze`
- [x] `POST /v1/assistant/chat`
- [x] `pytest` fixtures & tests ([tests/test_subscriptions.py](tests/test_subscriptions.py), [tests/test_features.py](tests/test_features.py))
- [x] No API keys in source; use environment variables (`GEMINI_API_KEY`)
