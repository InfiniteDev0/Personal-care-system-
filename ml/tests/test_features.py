"""
Leakage guard: cards built "as of" a date must not change when the FUTURE changes.

We build a tiny made-up shop, compute the cards at the cut-off, then add and edit things
that happen after the cut-off (new orders, clicks, devices, hearts, reviews, a later login).
If any card changes, a feature peeked at the future and the test fails.
"""
import pandas as pd
import pandas.testing as pdt
import pytest

from src import features as F

T = pd.Timestamp("2026-09-23")


def day(n: float) -> pd.Timestamp:
    """n days after the cut-off (negative = before)."""
    return T + pd.Timedelta(days=n)


@pytest.fixture
def shop() -> dict:
    customers = pd.DataFrame({
        "user_id": [1, 2, 3],
        "created_at": [day(-200), day(-150), day(-20)],
        "date_of_birth": ["1995-04-18", "1990-01-02", None],
        "last_login_at": [day(-5), day(-90), day(-3)],
    })
    orders = pd.DataFrame({
        "order_id": [10, 11, 12, 13, 14],
        "user_id": [1, 1, 2, 3, 1],
        "status": ["DELIVERED", "DELIVERED", "DELIVERED", "CANCELLED", "DELIVERED"],
        "total": [3000.0, 1200.0, 9000.0, 500.0, 1500.0],
        "discount_amount": [0.0] * 5,
        "created_at": [day(-100), day(-60), day(-80), day(-5), day(-10)],
    })
    items = pd.DataFrame({
        "order_id": [10, 11, 12, 13, 14], "user_id": [1, 1, 2, 3, 1],
        "status": ["DELIVERED", "DELIVERED", "DELIVERED", "CANCELLED", "DELIVERED"],
        "created_at": [day(-100), day(-60), day(-80), day(-5), day(-10)],
        "product_id": ["serum", "shampoo", "perfume", "serum", "serum"],     # user 1 re-buys the serum
        "category": ["skincare", "haircare", "fragrance", "skincare", "skincare"],
        "line_total": [3000.0, 1200.0, 9000.0, 500.0, 1500.0],
    })
    events = pd.DataFrame({
        "user_id": [1, 1, 1, 2, 3],
        "session_id": ["a", "a", "b", "c", "d"],
        "type": ["VIEW", "ADD_TO_CART", "VIEW", "VIEW", "SEARCH"],
        "timestamp": [day(-12), day(-12), day(-40), day(-85), day(-6)],
        "product_id": ["serum", "serum", "shampoo", "perfume", None],
    })
    return {
        "customers": customers, "orders": orders, "order_items": items, "events": events,
        "devices": pd.DataFrame({"user_id": [1, 2], "first_seen": [day(-200), day(-150)]}),
        "wishlist": pd.DataFrame({"user_id": [1], "created_at": [day(-30)]}),
        "reviews": pd.DataFrame({"user_id": [2], "created_at": [day(-60)]}),
    }


def add_future(shop: dict) -> dict:
    """Things that happen AFTER the cut-off. None of them may change the cards at T."""
    future = {k: v.copy() for k, v in shop.items()}
    future["orders"] = pd.concat([future["orders"], pd.DataFrame({
        "order_id": [20, 21], "user_id": [2, 1], "status": ["DELIVERED", "PAID"], "total": [5000.0, 700.0],
        "discount_amount": [500.0, 0.0], "created_at": [day(1), day(30)]})], ignore_index=True)
    future["order_items"] = pd.concat([future["order_items"], pd.DataFrame({
        "order_id": [20, 21], "user_id": [2, 1], "status": ["DELIVERED", "PAID"], "created_at": [day(1), day(30)],
        "product_id": ["perfume", "shampoo"], "category": ["fragrance", "haircare"],
        "line_total": [5000.0, 700.0]})], ignore_index=True)
    future["events"] = pd.concat([future["events"], pd.DataFrame({
        "user_id": [2, 2, 3], "session_id": ["z", "z", "y"], "type": ["VIEW", "PURCHASE", "ADD_TO_CART"],
        "timestamp": [day(0), day(1), day(2)], "product_id": ["perfume", "perfume", "serum"]})], ignore_index=True)
    future["devices"] = pd.concat([future["devices"], pd.DataFrame({"user_id": [3, 1], "first_seen": [day(5), day(6)]})],
                                  ignore_index=True)
    future["wishlist"] = pd.concat([future["wishlist"], pd.DataFrame({"user_id": [2], "created_at": [day(3)]})],
                                   ignore_index=True)
    future["reviews"] = pd.concat([future["reviews"], pd.DataFrame({"user_id": [1], "created_at": [day(4)]})],
                                  ignore_index=True)
    future["customers"]["last_login_at"] = day(40)          # a login after the cut-off
    future["customers"] = pd.concat([future["customers"], pd.DataFrame({   # someone who joins later
        "user_id": [4], "created_at": [day(10)], "date_of_birth": ["2000-01-01"], "last_login_at": [day(10)]})],
        ignore_index=True)
    return future


def test_future_data_does_not_change_features(shop):
    before = F.build_features(shop, T)
    after = F.build_features(add_future(shop), T)
    pdt.assert_frame_equal(before, after)


def test_people_who_join_after_the_cutoff_get_no_card(shop):
    assert 4 not in F.build_features(add_future(shop), T).index


def test_the_guard_can_fail(shop):
    """Sanity check: changing the PAST must change the cards (so the test above means something)."""
    changed = {k: v.copy() for k, v in shop.items()}
    changed["orders"].loc[changed["orders"]["order_id"] == 10, "total"] = 999.0
    assert not F.build_features(shop, T).equals(F.build_features(changed, T))


def test_features_match_the_story(shop):
    f = F.build_features(shop, T)
    assert f.loc[1, "recency_days"] == pytest.approx(10)
    assert f.loc[1, "avg_order_value"] == pytest.approx(1900)          # (3000 + 1200 + 1500) / 3
    assert f.loc[1, "orders_last_30"] == 1 and f.loc[1, "visits_last_30"] == 1
    assert list(f.columns) == F.FEATURES                               # no last_login_at, no persona, nothing extra


def test_personal_care_rhythm(shop):
    f = F.build_features(shop, T)
    assert f.loc[1, "usual_gap_days"] == pytest.approx(45)             # gaps of 40 and 50 days -> median 45
    assert f.loc[1, "refill_overdue"] == pytest.approx(10 / 45)        # 10 days since the last order
    assert f.loc[1, "repeat_buy_share"] == pytest.approx(1 / 3)        # the serum was bought twice
    assert f.loc[1, "departments_bought"] == 2
    assert f.loc[2, "usual_gap_days"] == pytest.approx(45)             # one order: borrows the typical rhythm
    assert f.loc[3, "avg_order_value"] == 0                            # a cancelled order is not a purchase


def test_labels_use_only_the_window_after_the_cutoff(shop):
    assert F.build_labels(add_future(shop), T).to_dict() == {1: 0, 2: 0}   # both bought again within 60 days
    assert F.build_labels(shop, T).to_dict() == {1: 1, 2: 1}               # without the future, both churned


def test_an_empty_shop_does_not_crash(shop):
    """A fresh database (or one being wiped by `pnpm data:generate`): customers, but no orders or clicks.
    Empty tables still have date columns, cards still build, and "today" explains itself."""
    empty = {k: v.iloc[0:0].copy() for k, v in shop.items()}
    empty["customers"] = shop["customers"]
    empty = {k: v.astype({c: "object" for c in v.columns if c.endswith("_at") or c in ("timestamp", "first_seen")})
             if k != "customers" else v for k, v in empty.items()}     # what an empty SQL result looks like
    from src.data_loader import _dates
    for name, cols in {"orders": ["created_at"], "order_items": ["created_at"], "events": ["timestamp"],
                       "devices": ["first_seen"], "wishlist": ["created_at"], "reviews": ["created_at"]}.items():
        _dates(empty[name], *cols)
    cards = F.build_features(empty, T)
    assert len(cards) == 3 and (cards["orders_last_30"] == 0).all()
    with pytest.raises(RuntimeError, match="data:generate"):
        F.data_end(empty)
