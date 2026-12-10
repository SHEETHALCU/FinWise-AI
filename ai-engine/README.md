# FinWise AI – AI Engine (Member 3)

**Stack:** Python, FastAPI, Pandas, NumPy, Scikit-learn, LLM APIs  
**Branch:** `feature/ai-engine`

## Purpose

Subscription pattern detection, spending analytics, budgeting recommendations, assistant chat (server-side).

## Before you start

1. [docs/project-architecture.md](../docs/project-architecture.md) (§2.3)
2. [docs/integration-guide.md](../docs/integration-guide.md) – AI route contracts

## Setup (once `requirements.txt` exists)

```bash
cd ai-engine
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Deliverable checklist

- [ ] `POST /v1/subscriptions/analyze`
- [ ] `POST /v1/assistant/chat`
- [ ] pytest fixtures for sample transactions
- [ ] No API keys in source; use environment variables