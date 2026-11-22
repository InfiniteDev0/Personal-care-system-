"""
The knobs of the practice-guest machine, all in one place.

Change a number and run the generator again. Same SEED + same "today" = exactly
the same customers, orders and clicks every time (that is what "repeatable" means).
"""
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

# Same seed -> same "random" story every time (like shuffling a deck the same way)
SEED = 42

# How many practice customers and how much history
N_CUSTOMERS = 500
HISTORY_DAYS = 365

# Churn: the cut-off sits this many days before "today". The AI may only look at what
# happened BEFORE the cut-off; whether a customer buys again AFTER it is the answer.
CHURN_WINDOW_DAYS = 60

# Share of customers who slowly drift away before the cut-off (the future churners)
FADER_SHARE = 0.25
# ...and the share of those faders who surprise us and come back after the cut-off (real life is messy)
COMEBACK_SHARE = 0.2

# Generated customers get ids from 1001 up AND an @example.* email (domains reserved
# for examples, so they can never belong to a real person). Wiping checks BOTH, so the
# admin, Wanjiru, Aisha and real sign-ups are never touched.
FIRST_USER_ID = 1001
EMAIL_DOMAINS = ("example.com", "example.org", "example.net")
SESSION_PREFIX = "gen-"   # clickstream sessionId prefix (the website uses its own ids)
DEVICE_PREFIX = "gen-"    # user_devices.device_id prefix

# The only database name the generator will ever write to (never LuxuryShop's)
DATABASE_NAME = "dewlane"

# Times are stored in UTC, like the Java app. Our customers live in Kenya (UTC+3).
LOCAL_UTC_OFFSET_HOURS = 3

# The shop's money rules (same as the Java Pricing class)
FREE_DELIVERY_FROM = Decimal("3000.00")
DELIVERY_FEE = Decimal("250.00")

ROOT = Path(__file__).resolve().parents[2]          # the repo root
OUTPUT_DIR = ROOT / "ml" / "data" / "generated"     # git-ignored


def dates(today: date | None = None):
    """today, the churn cut-off, and the first day of history."""
    today = today or date.today()
    return today, today - timedelta(days=CHURN_WINDOW_DAYS), today - timedelta(days=HISTORY_DAYS)
