"""
Puts the practice data into the databases, and takes it out again.

wipe() removes ONLY generated data. A customer counts as generated when BOTH are true:
  * the user id is >= FIRST_USER_ID (1001), and
  * the email ends in @example.com / .org / .net
So the admin, Wanjiru, Aisha and real sign-ups (and their orders) are never touched,
and neither are the products. Generated clicks all have a "gen-" session id.
"""
import json
import math
from datetime import datetime

import bcrypt

from . import config
from .simulate import order_totals

GENERATED_USERS_SQL = (
    "SELECT id FROM users WHERE id >= %s AND (email LIKE '%%@example.com' OR email LIKE '%%@example.org' "
    "OR email LIKE '%%@example.net')"
)
RENUMBERED = ("users", "user_devices", "orders", "order_items", "payments", "wishlist_items", "cart_items",
              "churn_predictions", "retention_offers")


def generated_user_ids(cur) -> list[int]:
    cur.execute(GENERATED_USERS_SQL, (config.FIRST_USER_ID,))
    return [r[0] for r in cur.fetchall()]


def wipe(conn, mdb) -> dict:
    with conn.cursor() as cur:
        ids = generated_user_ids(cur)
        removed = {"customers": len(ids), "orders": 0}
        if ids:
            marks = ",".join(["%s"] * len(ids))
            removed["orders"] = cur.execute(f"DELETE FROM orders WHERE user_id IN ({marks})", ids)  # lines + payments cascade
            cur.execute(f"DELETE FROM users WHERE id IN ({marks})", ids)  # devices, wishlist, bag, predictions, offers cascade
        conn.commit()
        # next ids continue right after what is left (so the next real order is not DW-2026-004817)
        for table in RENUMBERED:
            cur.execute(f"SELECT COALESCE(MAX(id), 0) + 1 FROM {table}")
            cur.execute(f"ALTER TABLE {table} AUTO_INCREMENT = {int(cur.fetchone()[0])}")
    conn.commit()
    gone = {"sessionId": {"$regex": f"^{config.SESSION_PREFIX}"}}
    if ids:
        gone = {"$or": [gone, {"userId": {"$in": ids}}]}    # also their clicks from the real website
    removed["events"] = mdb.clickstream_events.delete_many(gone).deleted_count
    removed["reviews"] = mdb.reviews.delete_many({"userId": {"$in": ids}}).deleted_count if ids else 0
    refresh_ratings(mdb)
    return removed


def refresh_ratings(mdb):
    """Each product's star summary = the average of its reviews, rounded like the Java ReviewService."""
    summary = {s["_id"]: s for s in mdb.reviews.aggregate(
        [{"$group": {"_id": "$productId", "avg": {"$avg": "$rating"}, "n": {"$sum": 1}}}])}
    for p in mdb.products.find({}, {"_id": 1}):
        s = summary.get(p["_id"])
        mdb.products.update_one({"_id": p["_id"]}, {"$set": {"ratings": {
            "average": math.floor(s["avg"] * 10 + 0.5) / 10.0 if s else 0.0, "count": s["n"] if s else 0}}})


def _mask(phone: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())   # +254712345678 -> 2547****5678
    return digits[:4] + "****" + digits[-4:]


def write(conn, mdb, customers, world, password: str, end: datetime) -> None:
    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=10, prefix=b"2a")).decode()
    with conn.cursor() as cur:
        # ---- customers and their devices ---------------------------------------------
        cur.executemany(
            "INSERT INTO users (id, name, email, password_hash, role, phone, country, city, gender, date_of_birth, "
            "skin_type, hair_type, concerns, preferred_categories, is_active, created_at, updated_at, last_login_at) "
            "VALUES (%s,%s,%s,%s,'CUSTOMER',%s,'Kenya',%s,%s,%s,%s,%s,%s,%s,TRUE,%s,%s,%s)",
            [(c.id, c.name, c.email, hashed, c.phone, c.city, c.gender, c.dob,
              c.skin if c.profile_filled else None, c.hair if c.profile_filled else None,
              json.dumps(c.concerns) if c.profile_filled else None,
              json.dumps(c.preferred) if c.preferred else None,
              c.signup, c.signup, world.last_login.get(c.id, c.signup)) for c in customers])
        cur.executemany(
            "INSERT INTO user_devices (user_id, device_id, device_type, os, browser, first_seen, last_seen) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s)",
            [(c.id, d.device_id, d.type, d.os, d.browser, *world.device_seen[d.device_id])
             for c in customers for d in c.devices if d.device_id in world.device_seen])

        # ---- orders, lines, payments (ids in date order, so numbers read like a real shop's) ----
        cur.execute("SELECT COALESCE(MAX(id), 0) FROM orders")
        next_id = int(cur.fetchone()[0]) + 1
        world.orders.sort(key=lambda o: o.created)
        order_rows, line_rows, pay_rows = [], [], []
        for o in world.orders:
            o.id, next_id = next_id, next_id + 1
            for e in o.events:
                e["orderId"] = o.id
            subtotal, shipping, total = order_totals(o)
            c = o.user
            order_rows.append((o.id, f"DW-{o.created.year}-{o.id:06d}", c.id, o.status, subtotal, shipping, total,
                               c.name, c.local_phone, c.address, c.city, o.device, o.created, o.updated))
            for p, v, qty in o.lines:
                line_rows.append((o.id, p.id, v.sku, p.name, p.category, p.sub, v.label, v.price, qty))
            pay_rows.append((o.id, total, o.method, o.pay_status, o.reference, o.last4,
                             _mask(c.phone) if o.method == "MPESA" else None, o.paid_at, o.created))
        cur.executemany(
            "INSERT INTO orders (id, order_number, user_id, status, subtotal, discount_amount, shipping_fee, total, "
            "currency, shipping_name, shipping_phone, shipping_address, shipping_city, shipping_country, device_type, "
            "created_at, updated_at) VALUES (%s,%s,%s,%s,%s,0.00,%s,%s,'KES',%s,%s,%s,%s,'Kenya',%s,%s,%s)", order_rows)
        cur.executemany(
            "INSERT INTO order_items (order_id, product_id, sku, product_name, category, sub_category, variant_label, "
            "unit_price, quantity) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)", line_rows)
        cur.executemany(
            "INSERT INTO payments (order_id, amount, currency, method, status, reference, card_last4, mpesa_phone, "
            "paid_at, created_at) VALUES (%s,%s,'KES',%s,%s,%s,%s,%s,%s,%s)", pay_rows)

        # ---- wishlists and bags still open -------------------------------------------------
        cur.executemany("INSERT INTO wishlist_items (user_id, product_id, created_at) VALUES (%s,%s,%s)",
                        [(u, pid, when) for (u, pid), when in world.wishlists.items()])
        bag_rows = {}
        for u, lines in world.carts.items():
            for p, v, qty, when in lines:
                bag_rows[(u, v.sku)] = (u, p.id, v.sku, qty, when, when)
        cur.executemany("INSERT INTO cart_items (user_id, product_id, sku, quantity, created_at, updated_at) "
                        "VALUES (%s,%s,%s,%s,%s,%s)", list(bag_rows.values()))
    conn.commit()

    # ---- MongoDB: clicks and reviews --------------------------------------------------------
    for i in range(0, len(world.events), 5000):
        mdb.clickstream_events.insert_many(world.events[i:i + 5000], ordered=False)
    if world.reviews:
        mdb.reviews.insert_many(world.reviews, ordered=False)
    refresh_ratings(mdb)
