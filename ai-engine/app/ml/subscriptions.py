from collections import defaultdict
from datetime import timedelta
import re
from difflib import SequenceMatcher
from statistics import mean, stdev
from typing import Literal

try:
    from rapidfuzz import fuzz
except ImportError:
    class _FuzzFallback:
        @staticmethod
        def token_sort_ratio(a: str, b: str) -> float:
            sa = " ".join(sorted(a.lower().split()))
            sb = " ".join(sorted(b.lower().split()))
            return SequenceMatcher(None, sa, sb).ratio() * 100.0

    fuzz = _FuzzFallback()

from app.schemas import (
    DetectedSubscription,
    DuplicateSubscriptionGroup,
    SubscriptionDetectResponse,
    SubscriptionSummary,
    Transaction,
)

CadenceType = Literal["weekly", "biweekly", "monthly", "quarterly", "yearly"]

CADENCE_WINDOWS: dict[CadenceType, tuple[int, int, int]] = {
    "weekly": (5, 9, 7),
    "biweekly": (12, 17, 14),
    "monthly": (26, 35, 30),
    "quarterly": (82, 98, 90),
    "yearly": (350, 380, 365),
}

CADENCE_TO_ANNUAL_FACTOR: dict[CadenceType, float] = {
    "weekly": 52.0,
    "biweekly": 26.0,
    "monthly": 12.0,
    "quarterly": 4.0,
    "yearly": 1.0,
}

CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "video_streaming": (
        "netflix",
        "disney",
        "hulu",
        "prime video",
        "amazon prime",
        "hbo",
        "max",
        "youtube",
        "apple tv",
        "hotstar",
        "jiohotstar",
        "sonyliv",
        "zee5",
        "jiocinema",
    ),
    "music_streaming": (
        "spotify",
        "apple music",
        "tidal",
        "pandora",
        "deezer",
        "gaana",
        "jiosaavn",
        "wynk",
    ),
    "cloud_storage": ("icloud", "google one", "dropbox", "onedrive", "box"),
    "productivity": (
        "notion",
        "chatgpt",
        "openai",
        "microsoft 365",
        "adobe",
        "canva",
        "grammarly",
    ),
    "fitness": ("planet fitness", "equinox", "peloton", "strava", "gym", "fitbit", "cultfit", "cult fit"),
    "telecom_internet": ("jio", "airtel", "act fibernet", "comcast", "xfinity", "verizon"),
    "gaming": ("xbox", "playstation", "nintendo", "steam", "twitch"),
    "news_media": ("nytimes", "wsj", "medium", "substack", "economist"),
}

_NOISE_PATTERNS = (
    r"\*+\d+",
    r"#\d+",
    r"\b(?:com|net|org|io|co|usa)\b",
    r"\b(?:monthly|annual|yearly|subscription|sub|bill|autopay|pos|ach|debit|premium|basic|pro|plan|family|individual)\b",
    r"[^a-z0-9\s]",
)

#cleans noisy bank merchant string
def normalize_merchant(merchant_name: str) -> str:
    """Clean noisy bank merchant strings into a comparable lowercase name."""
    cleaned = merchant_name.lower().strip()
    for pattern in _NOISE_PATTERNS:
        cleaned = re.sub(pattern, " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned or merchant_name.lower().strip()

#fuzzy string clustering via rapidfuzz.fuzz.token_sort_ratio.
def cluster_merchants(
    merchant_names: list[str], similarity_threshold: int = 82
) -> dict[str, str]:
    """Map raw merchant names to canonical normalized names using fuzzy matching."""
    canonical_representatives: list[str] = []
    mapping: dict[str, str] = {}

    for raw in merchant_names:
        norm = normalize_merchant(raw)
        matched_rep = None
        for rep in canonical_representatives:
            if fuzz.token_sort_ratio(norm, rep) >= similarity_threshold:
                matched_rep = rep
                break
        if matched_rep is None:
            canonical_representatives.append(norm)
            matched_rep = norm
        mapping[raw] = matched_rep

    return mapping

#maps merchants to service categories (video_streaming, music_streaming, cloud_storage, etc.) to find duplicates.
def classify_service_category(canonical_merchant: str) -> str:
    """Classify a subscription into a functional category for duplicate detection."""
    lower = canonical_merchant.lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            return category
    return "other"

#_infer_cadence & _assess_forgotten_risk — detects weekly/biweekly/monthly/quarterly/yearly billing cycles and forgotten-subscription risk.
def _infer_cadence(deltas: list[int]) -> tuple[CadenceType | None, float]:
    """Determine billing cadence and regularity score from sorted date deltas."""
    if not deltas:
        return None, 0.0

    avg_delta = mean(deltas)
    for cadence, (low, high, nominal) in CADENCE_WINDOWS.items():
        if low <= avg_delta <= high:
            in_window = sum(1 for d in deltas if low <= d <= high)
            regularity = in_window / len(deltas)
            deviation = abs(avg_delta - nominal) / nominal
            score = max(0.0, min(1.0, regularity * (1.0 - min(deviation, 0.5))))
            return cadence, score

    return None, 0.0


def _assess_forgotten_risk(
    avg_amount: float,
    occurrences: int,
    service_category: str,
    duplicate_categories: set[str],
) -> Literal["low", "medium", "high"]:
    """Estimate whether a subscription is likely forgotten or overlooked."""
    if service_category in duplicate_categories:
        return "high"
    if avg_amount <= 10.0 and occurrences >= 3:
        return "high"
    if avg_amount <= 20.0 and occurrences >= 2:
        return "medium"
    return "low"

#main pipeline combining all of the above.
def detect_subscriptions(transactions: list[Transaction]) -> SubscriptionDetectResponse:
    """Identify recurring, forgotten-risk, and duplicate subscriptions."""
    debits = [tx for tx in transactions if tx.tx_type == "debit" and tx.amount > 0]
    if not debits:
        return SubscriptionDetectResponse(
            subscriptions=[],
            duplicate_groups=[],
            summary=SubscriptionSummary(
                total_subscriptions=0,
                estimated_monthly_spend=0.0,
                estimated_annual_spend=0.0,
                duplicate_group_count=0,
                high_forgotten_risk_count=0,
            ),
        )

    merchant_map = cluster_merchants([tx.merchant_name for tx in debits])
    grouped: dict[str, list[Transaction]] = defaultdict(list)
    for tx in debits:
        grouped[merchant_map[tx.merchant_name]].append(tx)

    candidates: list[dict] = []
    for canonical, txs in grouped.items():
        if len(txs) < 2:
            continue

        txs_sorted = sorted(txs, key=lambda t: t.tx_date)
        deltas = [
            (txs_sorted[i].tx_date - txs_sorted[i - 1].tx_date).days
            for i in range(1, len(txs_sorted))
        ]
        # Filter out same-day duplicate swipes when computing cadence
        non_zero_deltas = [d for d in deltas if d > 0]
        cadence, cadence_score = _infer_cadence(non_zero_deltas)
        if cadence is None or cadence_score < 0.5:
            continue

        amounts = [t.amount for t in txs_sorted]
        avg_amount = mean(amounts)
        amount_cv = (stdev(amounts) / avg_amount) if len(amounts) > 1 and avg_amount > 0 else 0.0
        if amount_cv > 0.2:
            continue

        amount_stability = max(0.0, 1.0 - amount_cv)
        confidence = round(0.6 * cadence_score + 0.4 * amount_stability, 2)
        if confidence < 0.6:
            continue

        service_category = classify_service_category(canonical)
        annualized_cost = round(avg_amount * CADENCE_TO_ANNUAL_FACTOR[cadence], 2)
        nominal_days = CADENCE_WINDOWS[cadence][2]
        last_date = txs_sorted[-1].tx_date
        next_renewal = last_date + timedelta(days=nominal_days)

        candidates.append(
            {
                "canonical_merchant": canonical.title(),
                "service_category": service_category,
                "cadence": cadence,
                "average_amount": round(avg_amount, 2),
                "annualized_cost": annualized_cost,
                "occurrences": len(txs_sorted),
                "last_charged_date": last_date,
                "next_renewal_date": next_renewal,
                "confidence": confidence,
                "matched_merchants": sorted({t.merchant_name for t in txs_sorted}),
            }
        )

    # Identify duplicate / overlapping service categories
    by_category: dict[str, list[dict]] = defaultdict(list)
    for item in candidates:
        if item["service_category"] != "other":
            by_category[item["service_category"]].append(item)

    duplicate_categories = {
        cat for cat, items in by_category.items() if len(items) >= 2
    }

    subscriptions = [
        DetectedSubscription(
            **item,
            forgotten_risk=_assess_forgotten_risk(
                item["average_amount"],
                item["occurrences"],
                item["service_category"],
                duplicate_categories,
            ),
        )
        for item in sorted(candidates, key=lambda x: x["annualized_cost"], reverse=True)
    ]

    duplicate_groups: list[DuplicateSubscriptionGroup] = []
    for cat in sorted(duplicate_categories):
        items = by_category[cat]
        monthly_costs = sorted(item["annualized_cost"] / 12.0 for item in items)
        combined_monthly = round(sum(monthly_costs), 2)
        # Keeping the most expensive or cheapest single service saves the rest
        potential_savings = round(sum(monthly_costs[:-1]), 2)
        duplicate_groups.append(
            DuplicateSubscriptionGroup(
                service_category=cat,
                merchants=[item["canonical_merchant"] for item in items],
                combined_monthly_cost=combined_monthly,
                potential_monthly_savings=potential_savings,
            )
        )

    estimated_annual = round(sum(s.annualized_cost for s in subscriptions), 2)
    estimated_monthly = round(estimated_annual / 12.0, 2)
    high_risk_count = sum(1 for s in subscriptions if s.forgotten_risk == "high")

    return SubscriptionDetectResponse(
        subscriptions=subscriptions,
        duplicate_groups=duplicate_groups,
        summary=SubscriptionSummary(
            total_subscriptions=len(subscriptions),
            estimated_monthly_spend=estimated_monthly,
            estimated_annual_spend=estimated_annual,
            duplicate_group_count=len(duplicate_groups),
            high_forgotten_risk_count=high_risk_count,
        ),
    )
