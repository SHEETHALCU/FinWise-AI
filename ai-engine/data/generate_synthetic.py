"""Generate a 6-month synthetic transaction dataset for FinWise AI testing."""

from datetime import date, timedelta
import json
from pathlib import Path
import random


def generate_transactions(months: int = 6, seed: int = 42) -> list[dict]:
    rng = random.Random(seed)
    start_date = date(2026, 6, 1)
    transactions: list[dict] = []
    tx_counter = 1

    def add_tx(
        tx_date: date,
        amount: float,
        merchant_name: str,
        description: str = "",
        tx_type: str = "debit",
    ) -> None:
        nonlocal tx_counter
        transactions.append(
            {
                "transaction_id": f"tx_{tx_counter:04d}",
                "tx_date": tx_date.isoformat(),
                "amount": round(amount, 2),
                "currency": "USD",
                "merchant_name": merchant_name,
                "description": description,
                "tx_type": tx_type,
            }
        )
        tx_counter += 1

    # Recurring subscriptions (with noisy merchant names & overlapping categories)
    netflix_variants = ["NETFLIX.COM *8492", "Netflix Monthly", "NETFLIX.COM *1120"]
    spotify_variants = ["SPOTIFY USA *4412", "Spotify Premium"]
    apple_music_variants = ["APPLE.COM/BILL MUSIC", "Apple Music"]
    icloud_variants = ["APPLE ICLOUD *331", "Apple iCloud"]

    for m in range(months):
        month_start = start_date + timedelta(days=30 * m)
        # Income
        add_tx(month_start, 4200.00, "ACME CORP PAYROLL", "Monthly Salary", "credit")

        # Duplicate video streaming? (Netflix alone vs Disney+)
        add_tx(month_start + timedelta(days=2), 15.99, netflix_variants[m % len(netflix_variants)], "Streaming")
        add_tx(month_start + timedelta(days=5), 13.99, "DISNEY PLUS *991", "Streaming")

        # Duplicate music streaming (Spotify + Apple Music)
        add_tx(month_start + timedelta(days=7), 11.99, spotify_variants[m % len(spotify_variants)], "Music")
        add_tx(month_start + timedelta(days=9), 10.99, apple_music_variants[m % len(apple_music_variants)], "Music")

        # Small forgotten subscription
        add_tx(month_start + timedelta(days=14), 2.99, icloud_variants[m % len(icloud_variants)], "Cloud Storage")

        # Non-recurring everyday spending
        for _ in range(10):
            day_offset = rng.randint(0, 28)
            merchant, low, high = rng.choice(
                [
                    ("Trader Joes", 32.0, 95.0),
                    ("Starbucks", 4.5, 9.5),
                    ("Uber Trip", 12.0, 35.0),
                    ("Target", 18.0, 120.0),
                    ("Chipotle", 11.0, 18.0),
                ]
            )
            add_tx(month_start + timedelta(days=day_offset), rng.uniform(low, high), merchant)

    transactions.sort(key=lambda t: t["tx_date"])
    return transactions


if __name__ == "__main__":
    out_path = Path(__file__).parent / "sample_transactions.json"
    data = generate_transactions()
    out_path.write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(f"Generated {len(data)} transactions at {out_path}")
