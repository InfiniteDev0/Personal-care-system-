"""
The waiter's notebook: reads the shop's records into pandas DataFrames.

A DataFrame is a spreadsheet that lives in Python: rows, named columns, and fast ways to
filter, group and add things up. Every loader returns one, so the rest of Phase 6 never
has to think about SQL or MongoDB again.

MySQL (the receipt book):    customers, orders, order_items, devices, wishlist, cart
MongoDB (the product album): products, events (clickstream), reviews

Like the generator, it refuses any database that is not called "dewlane".
"""
import json
import os
from decimal import Decimal
from functools import lru_cache
from pathlib import Path

import pandas as pd
import pymysql
from dotenv import load_dotenv
from pymongo import MongoClient

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")

DATABASE_NAME = "dewlane"

# Orders that count as real sales (cancelled and refunded ones don't)
PAID_STATUSES = ("PAID", "PROCESSING", "SHIPPED", "DELIVERED")


def _name(env: str) -> str:
    name = os.getenv(env, DATABASE_NAME)
    if name != DATABASE_NAME:
        raise RuntimeError(f"Refusing to read database '{name}': only '{DATABASE_NAME}' is allowed.")
    return name


def _mysql():
    return pymysql.connect(
        host=os.getenv("MYSQL_HOST", "localhost"), port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.environ["MYSQL_USER"], password=os.environ["MYSQL_PASSWORD"],
        database=_name("MYSQL_DATABASE"), charset="utf8mb4", connect_timeout=5)


@lru_cache(maxsize=1)
def _mongo():
    """One MongoDB connection, opened on first use and then shared (opening one per call is slow)."""
    client = MongoClient(os.getenv("MONGODB_URI", "mongodb://localhost:27017"), serverSelectionTimeoutMS=5000)
    return client[_name("MONGODB_DATABASE")]


def _sql(query: str, params: tuple | None = None, conn=None) -> pd.DataFrame:
    """Run one SELECT and hand back a DataFrame (money columns become plain floats).
    Values always go in `params` (%s placeholders), never glued into the SQL text.
    Pass `conn` to reuse an open connection (each new one costs ~70 ms of handshake)."""
    if conn is None:
        with _mysql() as own:
            return _sql(query, params, own)
    with conn.cursor() as cur:
        cur.execute(query, params)
        df = pd.DataFrame(cur.fetchall(), columns=[c[0] for c in cur.description])
    for col in df.columns:
        filled = df[col].dropna()
        if len(filled) and isinstance(filled.iloc[0], Decimal):
            df[col] = df[col].astype(float)
    return df


def _dates(df: pd.DataFrame, *cols: str) -> pd.DataFrame:
    """Make sure date columns really are dates, even when the table is empty.
    (An empty column has no values for pandas to guess from, and `.dt` would then fail.)"""
    for col in cols:
        df[col] = pd.to_datetime(df[col])
    return df


def _json_list(value) -> list:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return []
    return json.loads(value) if isinstance(value, str) else list(value)


# ---- MySQL --------------------------------------------------------------------------------

def customers() -> pd.DataFrame:
    """One row per customer account (the admin is left out). The personal care profile is lower case."""
    df = _sql("""
        SELECT id AS user_id, name, city, gender, date_of_birth, skin_type, hair_type, concerns,
               preferred_categories, created_at, last_login_at
        FROM users WHERE role = 'CUSTOMER'""")
    for col in ("concerns", "preferred_categories"):
        df[col] = df[col].map(_json_list)
    for col in ("skin_type", "hair_type"):
        df[col] = df[col].map(lambda v: v.lower() if isinstance(v, str) else None)
    return _dates(df, "date_of_birth", "created_at", "last_login_at")


def orders() -> pd.DataFrame:
    return _dates(_sql("""
        SELECT id AS order_id, order_number, user_id, status, subtotal, discount_amount, shipping_fee, total,
               retention_offer_id, device_type, created_at
        FROM orders"""), "created_at")


def order_items() -> pd.DataFrame:
    return _dates(_sql("""
        SELECT oi.order_id, o.user_id, o.status, o.created_at, oi.product_id, oi.sku, oi.product_name,
               oi.category, oi.sub_category, oi.variant_label, oi.unit_price, oi.quantity, oi.line_total
        FROM order_items oi JOIN orders o ON o.id = oi.order_id"""), "created_at")


def devices() -> pd.DataFrame:
    return _dates(_sql("SELECT user_id, device_type, os, browser, first_seen, last_seen FROM user_devices"),
                  "first_seen", "last_seen")


def wishlist() -> pd.DataFrame:
    return _dates(_sql("SELECT user_id, product_id, created_at FROM wishlist_items"), "created_at")


def cart() -> pd.DataFrame:
    return _dates(_sql("SELECT user_id, product_id, sku, quantity, created_at FROM cart_items"), "created_at")


# ---- MongoDB ------------------------------------------------------------------------------

def products() -> pd.DataFrame:
    rows = []
    for p in _mongo().products.find():
        rows.append({
            "product_id": str(p["_id"]), "name": p["name"], "slug": p["slug"], "category": p["category"],
            "sub_category": p["subCategory"], "price": float(p["basePrice"].to_decimal()), "status": p["status"],
            "skin_types": [s.lower() for s in p.get("skinTypes", [])],
            "hair_types": [h.lower() for h in p.get("hairTypes", [])],
            "concerns": list(p.get("concerns", [])), "ingredients": list(p.get("keyIngredients", [])),
            "flags": list(p.get("flags", [])), "tags": list(p.get("tags", [])),
            "stock": sum(int(v.get("stock", 0)) for v in p.get("variants", [])),
            "rating": float(p.get("ratings", {}).get("average", 0)),
        })
    return pd.DataFrame(rows)


EVENT_COLUMNS = ["user_id", "session_id", "type", "product_id", "category", "query", "order_id", "device", "timestamp"]


def events() -> pd.DataFrame:
    """The clickstream: every VIEW, SEARCH, ADD_TO_CART, REMOVE_FROM_CART, WISHLIST and PURCHASE."""
    cursor = _mongo().clickstream_events.find(
        {}, {"_id": 0, "userId": 1, "sessionId": 1, "type": 1, "productId": 1, "category": 1, "query": 1,
             "orderId": 1, "device": 1, "timestamp": 1})
    df = pd.DataFrame(list(cursor))
    if df.empty:
        return _dates(pd.DataFrame(columns=EVENT_COLUMNS), "timestamp")
    df = df.rename(columns={"userId": "user_id", "sessionId": "session_id", "productId": "product_id",
                            "orderId": "order_id"})
    df["product_id"] = df["product_id"].map(lambda v: str(v) if v is not None and not pd.isna(v) else None)
    return _dates(df.reindex(columns=EVENT_COLUMNS), "timestamp")


def reviews() -> pd.DataFrame:
    df = pd.DataFrame(list(_mongo().reviews.find({}, {"_id": 0, "productId": 1, "userId": 1, "rating": 1,
                                                       "createdAt": 1})))
    if df.empty:
        return _dates(pd.DataFrame(columns=["product_id", "user_id", "rating", "created_at"]), "created_at")
    df = df.rename(columns={"productId": "product_id", "userId": "user_id", "createdAt": "created_at"})
    df["product_id"] = df["product_id"].astype(str)
    return _dates(df, "created_at")


# ---- live lookups for ONE customer (used by the FastAPI server) -----------------------------

def user_signals(user_id: int) -> dict:
    """One customer's clicks, order lines and profile, fresh from the databases (one MySQL visit)."""
    with _mysql() as conn:
        items = _sql("""
            SELECT o.user_id, o.status, o.created_at, oi.product_id
            FROM order_items oi JOIN orders o ON o.id = oi.order_id
            WHERE o.user_id = %s""", (int(user_id),), conn)
        profile = user_profile(user_id, conn)
    cursor = _mongo().clickstream_events.find(
        {"userId": int(user_id), "type": {"$in": ["VIEW", "WISHLIST", "ADD_TO_CART"]}, "productId": {"$ne": None}},
        {"_id": 0, "userId": 1, "type": 1, "productId": 1, "timestamp": 1})
    events = pd.DataFrame([{"user_id": e["userId"], "type": e["type"], "product_id": str(e["productId"]),
                            "timestamp": e["timestamp"]} for e in cursor],
                          columns=["user_id", "type", "product_id", "timestamp"])
    if items.empty:
        items = pd.DataFrame(columns=["user_id", "status", "created_at", "product_id"])
    return {"events": _dates(events, "timestamp"), "order_items": _dates(items, "created_at"), "profile": profile}


def user_profile(user_id: int, conn=None) -> dict:
    """A customer's skin type, hair type, concerns and favourite departments (empty if not filled in)."""
    df = _sql("SELECT skin_type, hair_type, concerns, preferred_categories FROM users WHERE id = %s",
              (int(user_id),), conn)
    if df.empty:
        return {}
    r = df.iloc[0]
    return {"skin": r["skin_type"].lower() if isinstance(r["skin_type"], str) else None,
            "hair": r["hair_type"].lower() if isinstance(r["hair_type"], str) else None,
            "concerns": _json_list(r["concerns"]), "preferred": _json_list(r["preferred_categories"])}


def unavailable_products() -> set:
    """Products that are hidden or sold out right now (so we never suggest them)."""
    out = set()
    for p in _mongo().products.find({}, {"status": 1, "variants.stock": 1}):
        if p.get("status") != "LIVE" or sum(int(v.get("stock", 0)) for v in p.get("variants", [])) <= 0:
            out.add(str(p["_id"]))
    return out


def load_all() -> dict:
    """Everything at once, as a dict of DataFrames."""
    return {"customers": customers(), "orders": orders(), "order_items": order_items(), "devices": devices(),
            "wishlist": wishlist(), "cart": cart(), "products": products(), "events": events(),
            "reviews": reviews()}
