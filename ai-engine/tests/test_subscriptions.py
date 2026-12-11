from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app
from app.ml.subscriptions import detect_subscriptions, normalize_merchant
from app.schemas import Transaction

client = TestClient(app)


def _monthly_txs(
    merchant_variants: list[str], amount: float, start: date, months: int = 4
) -> list[Transaction]:
    return [
        Transaction(
            transaction_id=f"{merchant_variants[0]}_{i}",
            tx_date=start + timedelta(days=30 * i),
            amount=amount,
            merchant_name=merchant_variants[i % len(merchant_variants)],
            tx_type="debit",
        )
        for i in range(months)
    ]


def test_normalize_merchant_strips_noise() -> None:
    assert normalize_merchant("NETFLIX.COM *8492") == "netflix"
    assert normalize_merchant("Spotify Monthly #12") == "spotify"


def test_detect_recurring_and_duplicate_subscriptions() -> None:
    start = date(2026, 1, 5)
    transactions = (
        _monthly_txs(["NETFLIX.COM *8492", "Netflix Monthly"], 15.99, start)
        + _monthly_txs(["Spotify Premium", "SPOTIFY USA *4412"], 11.99, start)
        + _monthly_txs(["Apple Music", "APPLE.COM/BILL MUSIC"], 10.99, start)
        + [
            Transaction(
                transaction_id="coffee_1",
                tx_date=start + timedelta(days=3),
                amount=5.75,
                merchant_name="Starbucks",
                tx_type="debit",
            )
        ]
    )

    result = detect_subscriptions(transactions)
    assert result.summary.total_subscriptions == 3
    assert result.summary.duplicate_group_count == 1
    assert result.duplicate_groups[0].service_category == "music_streaming"
    assert len(result.duplicate_groups[0].merchants) == 2


def test_health_and_detect_endpoint() -> None:
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    payload = {
        "transactions": [
            {
                "transaction_id": "t1",
                "tx_date": "2026-01-01",
                "amount": 9.99,
                "merchant_name": "SPOTIFY *123",
                "tx_type": "debit",
            },
            {
                "transaction_id": "t2",
                "tx_date": "2026-01-31",
                "amount": 9.99,
                "merchant_name": "Spotify Monthly",
                "tx_type": "debit",
            },
        ]
    }
    resp = client.post("/api/v1/subscriptions/detect", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["summary"]["total_subscriptions"] == 1
    assert data["subscriptions"][0]["cadence"] == "monthly"
