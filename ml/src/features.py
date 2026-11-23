"""
Turning people into numbers: one row (a "card") per customer, built only from what had
happened BEFORE a given date.

    build_features(data, as_of)   -> one card per customer, as known on `as_of`
    build_labels(data, cutoff)    -> churned 1/0 for the customers who count (docs/churn-definition.md)
    training_table(data)          -> cards at the cut-off + the answer, ready to train on

The leakage guard is built in: the first step cuts every table at `as_of`, so a feature can
never see the future, not even by accident. tests/test_features.py checks this.
"""
from datetime import timedelta

import numpy as np
import pandas as pd

from .data_loader import PAID_STATUSES

CHURN_WINDOW_DAYS = 60
DEFAULT_GAP_DAYS = 45.0      # a typical bottle's life, used when nobody has a second order yet
MAX_OVERDUE = 10.0           # "10 times later than usual" is already as late as it gets

# The features the models use, in a fixed order (saved with the model; the API feeds them in this order)
FEATURES = [
# (Number of orders, money spent and visit trend were tried and left out: they repeat other lines,
#  which made the Logistic Regression's "why?" confusing, e.g. "more orders = more risk".
#  Leaving them out kept the score the same. See docs/algorithm-rationale.md.)
    "recency_days",          # days since the last paid order
    "avg_order_value",       # money per paid order (KES)
    "orders_last_30",        # paid orders in the 30 days before as_of
    "orders_prev_30",        # ... and in the 30 days before that
    "visits_last_30",        # shop visits (sessions) in the last 30 days
    "visits_prev_30",        # ... and in the 30 days before that
    "days_since_last_visit",
    "views_last_30",
    "cart_adds",             # things put in the bag
    "cart_abandon_rate",     # share of visits with a bag that ended without buying
    "wishlist_count",
    "device_count",
    "tenure_days",           # how long they have been a customer
    "usual_gap_days",        # their usual days between orders (median)       <- personal care
    "refill_overdue",        # recency / usual gap (2 = twice as late as usual) <- personal care
    "repeat_buy_share",      # share of bought lines that were re-buys          <- personal care
    "departments_bought",    # how many departments they have bought from
    "review_count",
    "age",
]

# How each feature reads on the admin page ("why is this customer at risk?")
FEATURE_LABELS = {
    "recency_days": "Days since last order",
    "avg_order_value": "Average order (KES)",
    "orders_last_30": "Orders in the last 30 days",
    "orders_prev_30": "Orders in the 30 days before",
    "visits_last_30": "Visits in the last 30 days",
    "visits_prev_30": "Visits in the 30 days before",
    "days_since_last_visit": "Days since last visit",
    "views_last_30": "Products viewed in the last 30 days",
    "cart_adds": "Products added to bag",
    "cart_abandon_rate": "Share of bags left without buying",
    "wishlist_count": "Products in wishlist",
    "device_count": "Devices used",
    "tenure_days": "Days as a customer",
    "usual_gap_days": "Usual days between orders",
    "refill_overdue": "How overdue the next order is (x usual gap)",
    "repeat_buy_share": "Share of re-bought products",
    "departments_bought": "Departments bought from",
    "review_count": "Reviews written",
    "age": "Age",
}


def data_end(data: dict) -> pd.Timestamp:
    """'Today' for the data: the latest moment anything happened."""
    times = [t for t in (data["orders"]["created_at"].max(), data["events"]["timestamp"].max()) if pd.notna(t)]
    if not times:
        raise RuntimeError("The shop has no orders or clicks yet. Run `pnpm data:generate`, then `pnpm ml:train`.")
    return max(pd.Timestamp(t) for t in times)


def default_cutoff(data: dict) -> pd.Timestamp:
    """The churn cut-off: the start of the day CHURN_WINDOW_DAYS before the data ends."""
    return (data_end(data) - timedelta(days=CHURN_WINDOW_DAYS)).normalize()


def _before(df: pd.DataFrame, col: str, as_of: pd.Timestamp) -> pd.DataFrame:
    return df[pd.to_datetime(df[col]) < as_of] if len(df) else df


def _days(delta: pd.Series) -> pd.Series:
    return delta.dt.total_seconds() / 86400


def build_features(data: dict, as_of: pd.Timestamp) -> pd.DataFrame:
    """One card per customer who had signed up before `as_of`, using ONLY data from before `as_of`."""
    as_of = pd.Timestamp(as_of)

    # ---- 1. the leakage guard: cut every table at as_of ---------------------------------
    customers = _before(data["customers"], "created_at", as_of).set_index("user_id")
    orders = _before(data["orders"], "created_at", as_of)
    items = _before(data["order_items"], "created_at", as_of)
    events = _before(data["events"], "timestamp", as_of)
    events = events[events["user_id"].notna()]
    devices = _before(data["devices"], "first_seen", as_of)
    wishlist = _before(data["wishlist"], "created_at", as_of)
    reviews = _before(data["reviews"], "created_at", as_of)

    paid = orders[orders["status"].isin(PAID_STATUSES)]
    paid_items = items[items["status"].isin(PAID_STATUSES)]
    f = pd.DataFrame(index=customers.index)

    # ---- 2. RFM: recency, frequency, monetary ------------------------------------------
    by_user = paid.groupby("user_id")
    f["frequency"] = by_user.size()
    f["monetary"] = by_user["total"].sum()
    f["recency_days"] = _days(as_of - by_user["created_at"].max())
    f["avg_order_value"] = f["monetary"] / f["frequency"]

    # ---- 3. the trend: this month vs last month ----------------------------------------
    d30, d60 = as_of - timedelta(days=30), as_of - timedelta(days=60)
    f["orders_last_30"] = paid[paid["created_at"] >= d30].groupby("user_id").size()
    f["orders_prev_30"] = paid[(paid["created_at"] >= d60) & (paid["created_at"] < d30)].groupby("user_id").size()

    # One row per visit. (is_bag / is_buy are worked out for all rows at once, then "max" per visit =
    # "did it happen at least once": much faster than a Python function per visit.)
    sessions = events.assign(is_bag=events["type"] == "ADD_TO_CART", is_buy=events["type"] == "PURCHASE") \
        .groupby(["user_id", "session_id"]).agg(
            start=("timestamp", "min"), bag=("is_bag", "max"), bought=("is_buy", "max")).reset_index()
    f["visits_last_30"] = sessions[sessions["start"] >= d30].groupby("user_id").size()
    f["visits_prev_30"] = sessions[(sessions["start"] >= d60) & (sessions["start"] < d30)].groupby("user_id").size()
    f["days_since_last_visit"] = _days(as_of - sessions.groupby("user_id")["start"].max())
    views = events[events["type"] == "VIEW"]
    f["views_last_30"] = views[views["timestamp"] >= d30].groupby("user_id").size()

    # ---- 4. bag behaviour, likes, devices --------------------------------------------
    f["cart_adds"] = events[events["type"] == "ADD_TO_CART"].groupby("user_id").size()
    with_bag = sessions[sessions["bag"].astype(bool)]
    abandoned = with_bag[~with_bag["bought"].astype(bool)].groupby("user_id").size()
    f["cart_abandon_rate"] = abandoned / with_bag.groupby("user_id").size()
    f["wishlist_count"] = wishlist.groupby("user_id").size()
    f["device_count"] = devices.groupby("user_id").size()

    # ---- 5. the personal care rhythm: bottles run out, so loyal customers come back -----
    in_time = paid.sort_values("created_at")
    gaps = in_time.groupby("user_id")["created_at"].diff().dt.total_seconds() / 86400   # days since their previous order
    usual = gaps.groupby(in_time["user_id"]).median()
    f["usual_gap_days"] = usual
    if len(paid_items):
        first = paid_items.groupby(["user_id", "product_id"])["created_at"].transform("min")
        repeat = paid_items.assign(repeat=paid_items["created_at"] > first)
        f["repeat_buy_share"] = repeat.groupby("user_id")["repeat"].mean()
        f["departments_bought"] = paid_items.groupby("user_id")["category"].nunique()

    # ---- 6. who they are --------------------------------------------------------------
    f["tenure_days"] = _days(as_of - pd.to_datetime(customers["created_at"]))
    dob = pd.to_datetime(customers["date_of_birth"])
    f["age"] = (as_of - dob).dt.days / 365.25
    f["review_count"] = reviews.groupby("user_id").size() if len(reviews) else 0

    # ---- 7. tidy up: counts that never happened are 0; "never" recency = since sign-up --
    for col in FEATURES:
        if col not in f:
            f[col] = np.nan
    counts = ["frequency", "monetary", "avg_order_value", "orders_last_30", "orders_prev_30", "visits_last_30",
              "visits_prev_30", "views_last_30", "cart_adds", "cart_abandon_rate", "wishlist_count", "device_count",
              "repeat_buy_share", "departments_bought", "review_count"]
    f[counts] = f[counts].astype(float).fillna(0)
    f["recency_days"] = f["recency_days"].fillna(f["tenure_days"])
    f["days_since_last_visit"] = f["days_since_last_visit"].fillna(f["tenure_days"])
    # one order = no rhythm yet: assume a typical customer's rhythm (from data before as_of only)
    typical_gap = usual.median() if usual.notna().any() else DEFAULT_GAP_DAYS
    f["usual_gap_days"] = f["usual_gap_days"].fillna(typical_gap).clip(lower=1)
    f["refill_overdue"] = (f["recency_days"] / f["usual_gap_days"]).clip(upper=MAX_OVERDUE)
    f["age"] = f["age"].fillna(f["age"].median() if f["age"].notna().any() else 30.0)
    return f[FEATURES].astype(float)


def build_labels(data: dict, cutoff: pd.Timestamp, window_days: int = CHURN_WINDOW_DAYS) -> pd.Series:
    """churned = 1 if an eligible customer made NO paid order in the window after the cut-off."""
    cutoff = pd.Timestamp(cutoff)
    end = cutoff + timedelta(days=window_days)
    paid = data["orders"][data["orders"]["status"].isin(PAID_STATUSES)]
    before = set(paid.loc[paid["created_at"] < cutoff, "user_id"])
    after = set(paid.loc[(paid["created_at"] >= cutoff) & (paid["created_at"] < end), "user_id"])
    signed_up = set(data["customers"].loc[pd.to_datetime(data["customers"]["created_at"]) < cutoff, "user_id"])
    eligible = sorted(signed_up & before)
    return pd.Series([0 if u in after else 1 for u in eligible], index=pd.Index(eligible, name="user_id"), name="churned")


def training_table(data: dict, cutoff: pd.Timestamp | None = None) -> pd.DataFrame:
    """Cards as of the cut-off + the churn answer, for eligible customers only."""
    cutoff = pd.Timestamp(cutoff) if cutoff is not None else default_cutoff(data)
    return build_features(data, cutoff).join(build_labels(data, cutoff), how="inner")
