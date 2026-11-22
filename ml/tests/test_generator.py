"""
Tests for the practice-guest generator (Phase 5). No database needed: a small
pretend catalogue stands in for MongoDB.
"""
from datetime import date, datetime, timedelta
from decimal import Decimal

import numpy as np
import pytest

from data_generation import config, people, simulate
from data_generation.catalog import Product, Variant, log_price_z
from data_generation.personas import fit
from data_generation.writer import _mask

TODAY = date(2026, 11, 22)
TODAY_END = datetime(2026, 11, 23)


def _product(code, name, category, sub, price, skin=(), hair=(), concerns=()):
    variants = [Variant(f"DW-X-{code}-S", "small", Decimal(price), 20, 0),
                Variant(f"DW-X-{code}-L", "large", Decimal(price) * 2, 10, 1)]
    return Product(f"{code:024d}", name, name.lower().replace(" ", "-"), category, sub,
                   list(skin), list(hair), list(concerns), ["Glycerin"], variants)


CATALOGUE = [
    _product(101, "Oily Gel", "skincare", "cleansers", "1200.00", skin=["oily"], concerns=["acne", "oiliness"]),
    _product(102, "Dry Cream", "skincare", "moisturisers", "2400.00", skin=["dry"], concerns=["dryness"]),
    _product(201, "Curl Cream", "haircare", "styling", "1800.00", hair=["curly", "coily"], concerns=["frizz"]),
    _product(301, "Body Wash", "body-bath", "body-wash", "900.00"),
    _product(401, "Neroli EDP", "fragrance", "eau-de-parfum", "6500.00"),
    _product(501, "Beard Oil", "mens-grooming", "beard-care", "1500.00", concerns=["beard-itch"]),
]


def _customers(n=60, seed=7):
    old = config.N_CUSTOMERS
    config.N_CUSTOMERS = n
    try:
        rng = np.random.default_rng(seed)
        today, cutoff, start = config.dates(TODAY)
        return people.make_customers(rng, today, cutoff, start), rng
    finally:
        config.N_CUSTOMERS = old


def _world(seed=7, n=60):
    customers, rng = _customers(n, seed)
    today, cutoff, _ = config.dates(TODAY)
    return customers, simulate.simulate(customers, CATALOGUE, log_price_z(CATALOGUE), rng, today, cutoff, TODAY_END)


def test_same_seed_same_customers():
    a, _ = _customers()
    b, _ = _customers()
    assert [(c.email, c.persona, c.skin, c.signup) for c in a] == [(c.email, c.persona, c.skin, c.signup) for c in b]


def test_customers_are_obviously_fake_and_unique():
    customers, _ = _customers(200)
    emails = [c.email for c in customers]
    assert len(set(emails)) == len(emails)
    assert all(e.endswith(config.EMAIL_DOMAINS) for e in emails)
    assert customers[0].id == config.FIRST_USER_ID
    assert all(c.phone.startswith("+2547") and len(c.phone) == 13 for c in customers)


def test_fader_share_is_about_right():
    customers, _ = _customers(400)
    share = sum(c.persona.fader for c in customers) / len(customers)
    assert abs(share - config.FADER_SHARE) < 0.07


def test_fit_rewards_matching_skin_and_concerns():
    customers, _ = _customers(200)
    oily = next(c for c in customers if c.skin == "OILY" and c.persona.focus[0] == "skincare")
    assert fit(oily, CATALOGUE[0]) > fit(oily, CATALOGUE[1])   # oily gel beats dry cream for oily skin


def test_delivery_rule_matches_the_java_pricing():
    cheap = simulate.Order(None, TODAY_END, "MOBILE", "s", [(CATALOGUE[3], CATALOGUE[3].variants[0], 1)])
    big = simulate.Order(None, TODAY_END, "MOBILE", "s", [(CATALOGUE[4], CATALOGUE[4].variants[0], 1)])
    assert simulate.order_totals(cheap) == (Decimal("900.00"), Decimal("250.00"), Decimal("1150.00"))
    assert simulate.order_totals(big) == (Decimal("6500.00"), Decimal("0.00"), Decimal("6500.00"))


def test_payments_follow_the_shop_rules():
    _, world = _world()
    assert world.orders, "the simulation should produce orders"
    for o in world.orders:
        assert o.created < TODAY_END
        if o.method == "CASH_ON_DELIVERY":
            expected = {"DELIVERED": "SUCCEEDED", "REFUNDED": "REFUNDED", "CANCELLED": "FAILED"}.get(o.status, "PENDING")
        else:
            expected = "REFUNDED" if o.status in ("CANCELLED", "REFUNDED") else "SUCCEEDED"
        assert o.pay_status == expected, (o.method, o.status, o.pay_status)
        assert (o.last4 is not None) == (o.method == "CARD")
    refs = [o.reference for o in world.orders]
    assert len(set(refs)) == len(refs)


def test_faders_go_quiet_after_the_cutoff():
    customers, world = _world(n=120)
    _, cutoff, _ = config.dates(TODAY)
    cutoff_dt = datetime(cutoff.year, cutoff.month, cutoff.day)
    gone = {c.id for c in customers if c.persona.fader and not c.persona.comes_back}
    late = [e for e in world.events if e["userId"] in gone and e["timestamp"] >= cutoff_dt]
    assert gone and not late


def test_purchase_clicks_match_order_lines():
    _, world = _world()
    assert sum(len(o.lines) for o in world.orders) == sum(e["type"] == "PURCHASE" for e in world.events)


@pytest.mark.parametrize("phone,masked", [("+254712345678", "2547****5678"), ("+254700000101", "2547****0101")])
def test_mpesa_phone_is_masked_like_java(phone, masked):
    assert _mask(phone) == masked
