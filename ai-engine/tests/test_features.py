from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _sample_transactions() -> list[dict]:
    txs: list[dict] = []
    for m in range(3):
        base = date(2026, m + 1, 1)
        txs.extend(
            [
                {
                    "transaction_id": f"inc_{m}",
                    "tx_date": base.isoformat(),
                    "amount": 4000.0,
                    "merchant_name": "ACME CORP PAYROLL",
                    "description": "Salary",
                    "tx_type": "credit",
                },
                {
                    "transaction_id": f"sub_sp_{m}",
                    "tx_date": (base + timedelta(days=2)).isoformat(),
                    "amount": 11.99,
                    "merchant_name": "Spotify Premium",
                    "tx_type": "debit",
                },
                {
                    "transaction_id": f"sub_am_{m}",
                    "tx_date": (base + timedelta(days=3)).isoformat(),
                    "amount": 10.99,
                    "merchant_name": "Apple Music",
                    "tx_type": "debit",
                },
                {
                    "transaction_id": f"food_{m}",
                    "tx_date": (base + timedelta(days=5)).isoformat(),
                    "amount": 12.50,
                    "merchant_name": "Starbucks Coffee",
                    "tx_type": "debit",
                },
                {
                    "transaction_id": f"food2_{m}",
                    "tx_date": (base + timedelta(days=10)).isoformat(),
                    "amount": 14.00,
                    "merchant_name": "Chipotle",
                    "tx_type": "debit",
                },
                {
                    "transaction_id": f"travel_{m}",
                    "tx_date": (base + timedelta(days=12)).isoformat(),
                    "amount": 25.00,
                    "merchant_name": "Uber Trip",
                    "tx_type": "debit",
                },
            ]
        )
    # Inject one clear unusual expense spike in food
    txs.append(
        {
            "transaction_id": "food_spike",
            "tx_date": "2026-03-18",
            "amount": 350.0,
            "merchant_name": "Chipotle Catering",
            "description": "restaurant",
            "tx_type": "debit",
        }
    )
    return txs


def test_categorize_endpoint() -> None:
    resp = client.post(
        "/api/v1/transactions/categorize",
        json={"transactions": _sample_transactions()},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "food" in data["category_counts"]
    assert "income" in data["category_counts"]


def test_spending_analysis_endpoint() -> None:
    resp = client.post(
        "/v1/spending/analyze",
        json={"transactions": _sample_transactions()},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["monthly_trends"]) == 3
    assert len(data["unusual_expenses"]) >= 1
    assert data["unusual_expenses"][0]["transaction_id"] == "food_spike"
    assert data["forecast_next_month_spend"] > 0
    assert data["spending_personality"] in {
        "high_saver",
        "balanced_saver",
        "weekend_spender",
        "lifestyle_spender",
        "impulse_spender",
        "tight_budget",
    }
    assert data["weekend_vs_weekday"]["weekend_tx_count"] + data["weekend_vs_weekday"]["weekday_tx_count"] > 0
    assert len(data["category_trends"]) >= 1
    assert len(data["insights"]) >= 1
    assert data["model_used"] in {"isolation_forest+zscore", "zscore+iqr_fallback"}


def test_budget_recommend_endpoint() -> None:
    resp = client.post(
        "/api/v1/budget/recommend",
        json={
            "transactions": _sample_transactions(),
            "debts": [
                {"name": "Credit Card", "balance": 1500.0, "apr_pct": 21.5, "minimum_payment": 50.0}
            ],
            "goals": [
                {"name": "Emergency Fund", "target_amount": 3000.0, "current_amount": 600.0, "target_months": 6}
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["estimated_monthly_income"] == 4000.0
    assert len(data["actions"]) >= 1
    assert "Credit Card" in data["debt_strategy_tip"]


def test_assistant_chat_endpoint_fallback() -> None:
    resp = client.post(
        "/api/v1/assistant/chat",
        json={
            "question": "How can I save more money each month?",
            "transactions": _sample_transactions(),
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["answer"]
    assert "informational financial guidance" in data["disclaimer"].lower()


def test_assistant_chat_greeting() -> None:
    for greeting in ("hi", "hlo", "Hello FinWise"):
        resp = client.post(
            "/v1/assistant/chat",
            json={"message": greeting},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "FinWise AI" in data["answer"]
        assert "How can I help" in data["answer"]
