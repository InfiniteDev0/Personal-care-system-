"""
The one command: wipe the old practice data, play a fresh year of it, save it, report.

    pnpm data:generate                     (wipe + generate)
    pnpm data:wipe                         (just remove the practice data)
    cd ml; .venv\\Scripts\\python -m data_generation.generate --today 2026-12-10   (pretend "today" is another day)

Same SEED + same "today" = exactly the same data every time.
"""
import argparse
import csv
from collections import Counter
from datetime import date, datetime, timedelta, timezone

import numpy as np

from . import catalog, config, db, people, simulate, writer


def main():
    ap = argparse.ArgumentParser(description="Dewlane practice guests (Phase 5)")
    ap.add_argument("--wipe-only", action="store_true", help="remove the generated data and stop")
    ap.add_argument("--today", type=date.fromisoformat, help="the 'today' of the simulation (default: real today)")
    args = ap.parse_args()

    today, cutoff, start = config.dates(args.today)
    # history ends "now" (UTC, like the database), or at the end of a chosen --today
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    end = min(now, datetime(today.year, today.month, today.day) + timedelta(days=1))

    conn, mdb = db.mysql(), db.mongo()
    removed = writer.wipe(conn, mdb)
    print(f"Wiped old practice data: {removed['customers']} customers, {removed['orders']} orders, "
          f"{removed['events']} clicks, {removed['reviews']} reviews")
    if args.wipe_only:
        return

    password = db.customer_password()
    rng = np.random.default_rng(config.SEED)
    products = catalog.load(mdb)
    print(f"Catalogue: {len(products)} live products. Playing {config.N_CUSTOMERS} customers "
          f"from {start} to {today} (churn cut-off {cutoff})...")

    customers = people.make_customers(rng, today, cutoff, start)
    world = simulate.simulate(customers, products, catalog.log_price_z(products), rng, today, cutoff, end)
    writer.write(conn, mdb, customers, world, password, end)
    _save_personas(customers)
    _summary(customers, world, cutoff)


def _save_personas(customers):
    """The secret character cards, for checking only (never in the database)."""
    config.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    path = config.OUTPUT_DIR / "personas.csv"
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["user_id", "email", "segment", "fader", "fade_start_days_before_cutoff", "comes_back", "focus",
                    "skin", "hair", "concerns", "signup"])
        for c in customers:
            p = c.persona
            w.writerow([c.id, c.email, p.segment, p.fader, p.fade_start_days_before_cutoff or "", p.comes_back, "|".join(p.focus),
                        c.skin, c.hair, "|".join(c.concerns), c.signup.date()])
    print(f"Personas (for checking only): {path.relative_to(config.ROOT)}")


def _summary(customers, world, cutoff):
    counted = [o for o in world.orders if o.status not in ("CANCELLED", "REFUNDED")]
    revenue = sum(simulate.order_totals(o)[2] for o in counted)
    statuses = Counter(o.status for o in world.orders)
    methods = Counter(o.method for o in world.orders)
    events = Counter(e["type"] for e in world.events)
    faders = {c.id for c in customers if c.persona.fader}
    bought = Counter(o.user.id for o in counted)

    # churn check: bought before the cut-off, then nothing after it (Phase 6 writes the full definition)
    cutoff_dt = datetime(cutoff.year, cutoff.month, cutoff.day)
    before = {o.user.id for o in counted if o.created < cutoff_dt}
    after = {o.user.id for o in counted if o.created >= cutoff_dt}
    churned = before - after
    caught = len(churned & faders)

    print("\n================ Practice guests: summary ================")
    print(f"Customers:        {len(customers)}  ({len(faders)} faders = {100 * len(faders) / len(customers):.0f}%), "
          f"{len(bought)} have bought at least once")
    print(f"Orders:           {len(world.orders)}  " + ", ".join(f"{k} {v}" for k, v in statuses.most_common()))
    print(f"Paid by:          " + ", ".join(f"{k} {v}" for k, v in methods.most_common()))
    print(f"Revenue:          KES {revenue:,.2f} (cancelled and refunded not counted)")
    print(f"Average order:    KES {revenue / max(1, len(counted)):,.2f}")
    print(f"Restock orders:   {world.restocks} ({100 * world.restocks / max(1, len(world.orders)):.0f}% re-bought "
          f"something that ran out)")
    print(f"Clicks:           {len(world.events)}  " + ", ".join(f"{k} {v}" for k, v in events.most_common()))
    print(f"Wishlist rows:    {len(world.wishlists)},  open bags: {len(world.carts)},  reviews: {len(world.reviews)}")
    print(f"Churn check:      {len(before)} customers bought before {cutoff}; {len(churned)} did not buy again "
          f"after it ({100 * len(churned) / max(1, len(before)):.0f}%)")
    print(f"                  of those, {caught} are faders and {len(churned) - caught} just went quiet by chance")
    print("============================================================")


if __name__ == "__main__":
    main()
