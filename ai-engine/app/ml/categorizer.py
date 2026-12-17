from collections import Counter, defaultdict
from functools import lru_cache
import math
import re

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
    ("swiggy food delivery", "food"),
    ("zomato restaurant order", "food"),
    ("blinkit zepto instamart grocery", "food"),
    ("bigbasket dmart supermarket", "food"),
    # shopping
    ("amazon marketplace order", "shopping"),
    ("target retail store", "shopping"),
    ("best buy electronics", "shopping"),
    ("ikea furniture home", "shopping"),
    ("nike zara apparel clothing", "shopping"),
    ("apple store hardware", "shopping"),
    ("ebay online shopping", "shopping"),
    ("flipkart myntra ajio fashion", "shopping"),
    ("nykaa meesho ecommerce", "shopping"),
    # travel
    ("uber trip rideshare", "travel"),
    ("lyft ride airport", "travel"),
    ("delta airlines flight ticket", "travel"),
    ("united airlines airfare", "travel"),
    ("airbnb hotel lodging", "travel"),
    ("marriott booking stay", "travel"),
    ("shell chevron gas station fuel", "travel"),
    ("metro transit train pass", "travel"),
    ("ola rapido auto cab", "travel"),
    ("irctc indigo vistara makemytravel", "travel"),
    # entertainment
    ("netflix streaming subscription", "entertainment"),
    ("spotify premium music", "entertainment"),
    ("apple music streaming", "entertainment"),
    ("disney plus hulu streaming", "entertainment"),
    ("amc cinema movie theater", "entertainment"),
    ("steam playstation xbox gaming", "entertainment"),
    ("youtube premium video", "entertainment"),
    ("hotstar jiohotstar sonyliv zee5", "entertainment"),
    ("bookmyshow pvr inox movie", "entertainment"),
    # bills
    ("electric power utility bill", "bills"),
    ("water sewer municipal utility", "bills"),
    ("comcast xfinity internet wifi", "bills"),
    ("verizon at&t mobile phone bill", "bills"),
    ("icloud google one cloud storage", "bills"),
    ("rent apartment lease", "bills"),
    ("geico auto insurance", "bills"),
    ("jio airtel vi mobile recharge", "bills"),
    ("bescom tata power act fibernet", "bills"),
    # healthcare
    ("cvs walgreens pharmacy medicine", "healthcare"),
    ("hospital clinic doctor visit", "healthcare"),
    ("dental care orthodontist", "healthcare"),
    ("planet fitness gym membership", "healthcare"),
    ("apollo pharmacy pharmeasy 1mg", "healthcare"),
    ("cultfit fitness wellness", "healthcare"),
    # income
    ("payroll salary direct deposit", "income"),
    ("acme corp payroll", "income"),
    ("freelance client payment", "income"),
    ("dividend interest credit", "income"),
]


class _PurePythonNaiveBayesClassifier:
    """Pure-Python Multinomial Naive Bayes fallback when compiled sklearn DLLs are blocked."""

    def __init__(self) -> None:
        self.classes_: list[str] = []
        self._class_log_prior: dict[str, float] = {}
        self._word_counts: dict[str, Counter[str]] = defaultdict(Counter)
        self._class_total_words: dict[str, int] = defaultdict(int)
        self._vocab: set[str] = set()

    @staticmethod
    def _tokenize(text: str) -> list[str]:
        tokens = re.findall(r"[a-z0-9]+", text.lower())
        bigrams = [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]
        return tokens + bigrams

    def fit(self, texts: list[str], labels: list[str]) -> "_PurePythonNaiveBayesClassifier":
        label_counts = Counter(labels)
        total_docs = len(labels)
        self.classes_ = sorted(label_counts.keys())

        for label, count in label_counts.items():
            self._class_log_prior[label] = math.log(count / total_docs)

        for text, label in zip(texts, labels):
            tokens = self._tokenize(text)
            self._word_counts[label].update(tokens)
            self._class_total_words[label] += len(tokens)
            self._vocab.update(tokens)
        return self

    def predict_proba(self, texts: list[str]) -> list[list[float]]:
        vocab_size = max(1, len(self._vocab))
        results: list[list[float]] = []

        for text in texts:
            tokens = self._tokenize(text)
            log_probs: list[float] = []
            for label in self.classes_:
                lp = self._class_log_prior[label]
                denom = self._class_total_words[label] + vocab_size
                counts = self._word_counts[label]
                for tok in tokens:
                    lp += math.log((counts[tok] + 1.0) / denom)
                log_probs.append(lp)

            max_lp = max(log_probs)
            exp_probs = [math.exp(lp - max_lp) for lp in log_probs]
            total = sum(exp_probs)
            results.append([p / total for p in exp_probs])

        return results

#_get_classifier — trains and caches a scikit-learn TfidfVectorizer + LogisticRegression pipeline (with _PurePythonNaiveBayesClassifier fallback if compiled DLLs are blocked).
@lru_cache(maxsize=1)
def _get_classifier():
    """Train and cache a TF-IDF + LogisticRegression classifier (with pure-Python fallback)."""
    texts = [text for text, _ in _TRAINING_EXAMPLES]
    labels = [label for _, label in _TRAINING_EXAMPLES]
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.linear_model import LogisticRegression
        from sklearn.pipeline import Pipeline

        pipeline = Pipeline(
            [
                ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True)),
                ("clf", LogisticRegression(max_iter=500, C=2.0)),
            ]
        )
        pipeline.fit(texts, labels)
        return pipeline
    except (ImportError, OSError):
        return _PurePythonNaiveBayesClassifier().fit(texts, labels)

#predict_category & categorize_transactions — predicts food, shopping, travel, entertainment, bills, healthcare, income, or other with confidence scores.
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
    best_idx = max(range(len(probs)), key=lambda i: probs[i])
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
