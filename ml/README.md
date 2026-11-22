# ml/: the smart waiter (Python)

Python 3.14 in `ml/.venv`. Phase 5 adds the **practice-guest generator**; Phase 6 adds the churn model,
the recommender and their FastAPI endpoints.

## Commands (run from the repo root)

| Command | What it does |
|---|---|
| `pnpm ml:setup` | create `ml\.venv` and install `requirements.txt` |
| `pnpm data:generate` | wipe the old practice data, then play a fresh year of it (~1.5 min) |
| `pnpm data:wipe` | remove the practice data only |
| `pnpm dev:ml` | the API on http://127.0.0.1:8002 (also started by `pnpm dev`) |
| `pnpm ml:test` | the Python tests (the generator tests need no database) |

`.env` needs `GEN_CUSTOMER_PASSWORD`: the one shared login password of every practice customer.

## Phase 5: practice guests (`data_generation/`)

Dewlane is a new shop with 3 demo users and no orders. A dashboard and an AI need history, so the
generator **plays a whole year** of 500 make-believe customers, using the real catalogue in MongoDB.

| File | Job |
|---|---|
| `config.py` | the knobs: seed 42, 500 customers, 365 days, churn cut-off 60 days before today, 25% faders |
| `db.py` | connects with the root `.env`; refuses any database not named `dewlane` |
| `catalog.py` | loads the LIVE products, sizes and prices (after any discount) from MongoDB |
| `personas.py` | the secret character cards, skin/hair concerns, how long each kind of bottle lasts, `fit()` |
| `people.py` | names, Kenyan towns and estates, phones (+2547…), devices, profile, sign-up date |
| `simulate.py` | the day-by-day dice: visits, searches, views, hearts, bag, orders, payments, reviews |
| `writer.py` | writes MySQL + MongoDB in bulk; `wipe()` removes only generated rows |
| `generate.py` | the one command, plus a summary report |

### Who the customers are

- **Profile (saved in MySQL, like a sign-up form):** gender (64% women), age ~29, town (55% Nairobi),
  skin type, hair type, concerns, "I mostly shop for" departments. 80% fill in skin/hair/concerns,
  70% pick departments; the rest leave them empty, as real people do.
- **Secret persona (never in the database):** written to `ml/data/generated/personas.csv` (git-ignored)
  so we can check later whether the AI found it.

| Segment | Share | Visits / week | Buys after filling the bag | Price taste | Re-buys a finished product |
|---|---|---|---|---|---|
| devoted | 22% | 1.1 | 62% | normal | 80% |
| enthusiast | 12% | 0.6 | 60% | pricier | 45% |
| deal_seeker | 24% | 0.7 | 42% | cheaper | 50% |
| casual | 42% | 0.45 | 42% | normal | 35% |

- **Faders (25%)** slowly visit less during the 1–4 months before the churn cut-off, then stop.
  These are the future churners the Phase 6 model must spot. 1 in 5 faders **comes back** after the
  cut-off, and some ordinary customers go quiet by chance, so the answer is not too easy.
- **Focus:** one or two favourite departments (men lean to Men's Grooming and Fragrance).

### What a visit looks like

1. **Restock:** a bottle bought earlier has run out (a serum lasts 40–60 days, a perfume 4–7 months,
   bigger sizes longer). If the customer decided to re-buy it, it goes straight into the bag.
2. Maybe a **search** (an ingredient, a concern or a product type, e.g. "niacinamide", "frizz").
3. A few **product views**, picked by `fit()`: matching skin type, hair type, concerns and favourite
   departments make a product far more likely to be looked at and bought.
4. Maybe a **heart** (wishlist), **add to bag**, a second thought (**remove**).
5. Sometimes an **order**: M-Pesa 62%, card 24%, cash on delivery 14%.

Busier days: evenings, Fridays, payday week, November–December; quieter in January.

### Rules the data follows (the same as the Java kitchen)

- Prices per size; delivery free from KES 3,000, otherwise KES 250; `total = subtotal + delivery`.
- Order numbers `DW-<year>-<id>`, in date order. Status by age: PAID → PROCESSING → SHIPPED → DELIVERED;
  ~3.5% CANCELLED, ~5.5% REFUNDED.
- Payments: card and M-Pesa SUCCEEDED (REFUNDED if cancelled/refunded); cash on delivery stays PENDING
  until DELIVERED, FAILED if cancelled. M-Pesa keeps only a masked phone (`2547****1234`).
- Clicks look like the real app's: VIEW/SEARCH from website pages, ADD_TO_CART / REMOVE_FROM_CART /
  WISHLIST / PURCHASE (one per order line, with `orderId`) from `/api`.
- Reviews: ~1 in 6 delivered products, verified purchase, more stars when the product suits the buyer.
- Stock in MongoDB is **not** reduced: it is today's shelf, and the history is the past.

### Repeatable

Same seed + same `--today` = the same data. The run stops at "now", so two runs on the same day at
different hours can differ slightly; pass `--today 2026-12-10` (from `ml/`:
`.venv\Scripts\python -m data_generation.generate --today 2026-12-10`) for an exact repeat.

### Safe to wipe

A row is "generated" only if the user id is ≥ 1001 **and** the email is `@example.com/.org/.net`.
Wiping deletes those customers (their orders, payments, devices, bags, wishlists cascade), clicks whose
`sessionId` starts with `gen-` or that belong to them, and their reviews, then recalculates ratings and
resets `AUTO_INCREMENT` so ids carry on from what is left.
