from collections import Counter
from functools import lru_cache

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.schemas import CategorizedTransaction, CategorizeResponse, Transaction

_TRAINING_EXAMPLES: list[tuple[str, str]] = [
    # food
    ("starbucks coffee latte", "food"),
    ("chipotle mexican grill", "food"),
    ("mcdonalds burger fast food", "food"),
    ("trader joes grocery supermarket", "food"),
    ("whole foods market groceries", "food"),
    ("ubereats doordash food delivery", "food"),
    ("dominos pizza restaurant", "food"),
    ("subway sandwich cafe", "food"),
    ("walmart grocery produce", "food"),
    # shopping
    ("amazon marketplace order", "shopping"),
    ("target retail store", "shopping"),
    ("best buy electronics", "shopping"),
    ("ikea furniture home", "shopping"),
    ("nike zara apparel clothing", "shopping"),
    ("apple store hardware", "shopping"),
    ("ebay online shopping", "shopping"),
    # travel
    ("uber trip rideshare", "travel"),
    ("lyft ride airport", "travel"),
    ("delta airlines flight ticket", "travel"),
    ("united airlines airfare", "travel"),
    ("airbnb hotel lodging", "travel"),
    ("marriott booking stay", "travel"),
    ("shell chevron gas station fuel", "travel"),
    ("metro transit train pass", "travel"),
    # entertainment
    ("netflix streaming subscription", "entertainment"),
    ("spotify premium music", "entertainment"),
    ("apple music streaming", "entertainment"),
    ("disney plus hulu streaming", "entertainment"),
    ("amc cinema movie theater", "entertainment"),
    ("steam playstation xbox gaming", "entertainment"),
    ("youtube premium video", "entertainment"),
    # bills
    ("electric power utility bill", "bills"),
    ("water sewer municipal utility", "bills"),
    ("comcast xfinity internet wifi", "bills"),
    ("verizon at&t mobile phone bill", "bills"),
    ("icloud google one cloud storage", "bills"),
    ("rent apartment lease", "bills"),
    ("geico auto insurance", "bills"),
    # healthcare
    ("cvs walgreens pharmacy medicine", "healthcare"),
    ("hospital clinic doctor visit", "healthcare"),
    ("dental care orthodontist", "healthcare"),
    ("planet fitness gym membership", "healthcare"),
    # income
    ("payroll salary direct deposit", "income"),
    ("acme corp payroll", "income"),
    ("freelance client payment", "income"),
    ("dividend interest credit", "income"),
]


@lru_cache(maxsize=1)
def _get_classifier() -> Pipeline:
    """Train and cache a lightweight TF-IDF + LogisticRegression expense classifier."""
    texts = [text for text, _ in _TRAINING_EXAMPLES]
    labels = [label for _, label in _TRAINING_EXAMPLES]
    pipeline = Pipeline(
        [
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True)),
            ("clf", LogisticRegression(max_iter=500, C=2.0)),
        ]
    )
    pipeline.fit(texts, labels)
    return pipeline


def predict_category(tx: Transaction) -> tuple[str, float]:
    """Predict category and confidence for a single transaction."""
    if tx.category:
        return tx.category.strip().lower(), 1.0

    if tx.tx_type == "credit":
        return "income", 0.95

    text = f"{tx.merchant_name} {tx.description}".strip()
    if not text:
        return "other", 0.5

    clf = _get_classifier()
    probs = clf.predict_proba([text])[0]
    best_idx = int(probs.argmax())
    best_label = str(clf.classes_[best_idx])
    confidence = round(float(probs[best_idx]), 2)

    if confidence < 0.25:
        return "other", confidence
    return best_label, confidence


def categorize_transactions(transactions: list[Transaction]) -> CategorizeResponse:
    """Classify a batch of transactions into spending categories."""
    enriched: list[CategorizedTransaction] = []
    counts: Counter[str] = Counter()

    for tx in transactions:
        category, confidence = predict_category(tx)
        counts[category] += 1
        enriched.append(
            CategorizedTransaction(
                transaction_id=tx.transaction_id,
                merchant_name=tx.merchant_name,
                description=tx.description,
                amount=tx.amount,
                tx_type=tx.tx_type,
                predicted_category=category,
                confidence=confidence,
            )
        )

    return CategorizeResponse(
        transactions=enriched,
        category_counts=dict(sorted(counts.items())),
    )
