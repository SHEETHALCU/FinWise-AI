from datetime import date

from app.ml.categorizer import categorize_transactions, predict_category
from app.ml.subscriptions import classify_service_category
from app.schemas import Transaction


def _tx(tx_id: str, merchant: str, description: str = "", tx_type: str = "debit", category: str | None = None) -> Transaction:
    return Transaction(
        transaction_id=tx_id,
        tx_date=date(2026, 12, 1),
        amount=199.0,
        merchant_name=merchant,
        description=description,
        tx_type=tx_type,
        category=category,
    )


def test_predict_category_expanded_merchants() -> None:
    assert predict_category(_tx("1", "Swiggy", "food delivery"))[0] == "food"
    assert predict_category(_tx("2", "Blinkit", "grocery"))[0] == "food"
    assert predict_category(_tx("3", "Flipkart", "online shopping"))[0] == "shopping"
    assert predict_category(_tx("4", "Ola Cabs", "ride"))[0] == "travel"
    assert predict_category(_tx("5", "Hotstar", "streaming"))[0] == "entertainment"
    assert predict_category(_tx("6", "Jio Fiber", "internet wifi"))[0] == "bills"
    assert predict_category(_tx("7", "Apollo Pharmacy", "medicine"))[0] == "healthcare"


def test_predict_category_credit_and_prelabeled_and_empty() -> None:
    cat_credit, conf_credit = predict_category(_tx("c1", "Employer", tx_type="credit"))
    assert cat_credit == "income"
    assert conf_credit >= 0.9

    cat_preset, conf_preset = predict_category(_tx("p1", "Unknown", category="Travel"))
    assert cat_preset == "travel"
    assert conf_preset == 1.0

    cat_empty, _ = predict_category(_tx("e1", ""))
    assert cat_empty == "other"


def test_categorize_transactions_batch_counts() -> None:
    batch = [
        _tx("b1", "Zomato"),
        _tx("b2", "Starbucks"),
        _tx("b3", "Myntra"),
        _tx("b4", "Payroll", tx_type="credit"),
    ]
    result = categorize_transactions(batch)
    assert len(result.transactions) == 4
    assert result.category_counts["food"] == 2
    assert result.category_counts["shopping"] == 1
    assert result.category_counts["income"] == 1


def test_subscription_service_category_expanded_merchants() -> None:
    assert classify_service_category("jiohotstar") == "video_streaming"
    assert classify_service_category("jiosaavn") == "music_streaming"
    assert classify_service_category("cultfit") == "fitness"
    assert classify_service_category("airtel") == "telecom_internet"
