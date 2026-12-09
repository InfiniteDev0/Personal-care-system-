# ml/: the smart waiter (Python)

Python 3.14 in `ml/.venv`. Phase 5: the **practice-guest generator**. Phase 6: the **churn model**, the
**recommender** and the **FastAPI** server the Java API calls. Why each choice, with all the numbers:
[`docs/algorithm-rationale.md`](../docs/algorithm-rationale.md); the churn definition and leakage rules:
[`docs/churn-definition.md`](../docs/churn-definition.md).

## Commands (run from the repo root)

| Command | What it does |
|---|---|
| `pnpm ml:setup` | create `ml\.venv` and install `requirements.txt` |
| `pnpm data:generate` | wipe the old practice data, then play a fresh year of it (~1.5 min) |
| `pnpm data:wipe` | remove the practice data only |
| `pnpm ml:train` | train both models -> `models/churn_model.pkl`, `models/recommender.pkl`, `models/metrics.json` + rows in MySQL `model_metrics` (~35 s) |
| `pnpm dev:ml` | the API on http://127.0.0.1:8002, docs at `/docs` (also started by `pnpm dev`) |
| `pnpm ml:test` | all Python tests (database/model tests skip if MySQL, MongoDB or the models are missing) |
| `pnpm ml:notebook` | the four lesson notebooks in JupyterLab (or open them in VS Code) |

`.env` needs `GEN_CUSTOMER_PASSWORD` (the shared password of every practice customer) and `ML_API_KEY`
(any long random string; the Java API signs every call with it and never sends the key itself).

The `.pkl` files are git-ignored (rebuild with `pnpm ml:train`); `metrics.json` is committed.
After retraining, restart the server or call `POST /refresh`. Order of a fresh setup:
`pnpm data:generate` -> `pnpm ml:train` -> `pnpm dev:ml`.

## Phase 6: the smart waiter (`src/`, `api/`, `notebooks/`)

| File | Job |
|---|---|
| `src/data_loader.py` | MySQL + MongoDB -> pandas DataFrames; live one-customer lookups for the API |
| `src/features.py` | the 19-number churn card per customer, built "as of" a date (leakage guard) + the labels |
| `src/evaluate.py` | the scorecards: accuracy, precision, recall, F1, ROC-AUC, precision@k, recall@k |
| `src/train_churn.py` | baseline rule vs Logistic Regression vs Random Forest; risk levels; the "why?" reasons |
| `src/recommender.py` | popularity, collaborative, content, profile, and the hybrid blend + shop rules |
| `src/train_recommender.py` | blend chosen on a practice test, then the time-based exam, then save |
| `src/train.py` | `pnpm ml:train`: both models + MySQL `model_metrics` |
| `api/main.py` | the endpoints; `schemas.py` (Pydantic), `store.py` (models in memory), `security.py` (request signatures), `training.py` (retrain in the background) |
| `notebooks/` | 01 explore · 02 features · 03 churn model · 04 recommender (`build_notebooks.py` rebuilds them) |

### Current scores (seed 42, trained 23 Nov 2026)

| Churn (hidden test, 88 customers) | | Recommendations (last 30 days, 141 customers) | |
|---|---|---|---|
| Model | Logistic Regression | Model | Hybrid |
| Accuracy | 0.78 (rule: 0.60) | Precision@5 | 0.17 (popularity: 0.12) |
| Precision / Recall | 0.71 / 0.77 | Recall@10 | 0.84 |
| ROC-AUC | 0.85 (CV 0.78) | Hit rate@10 | 0.89 |
| Real churn by level | HIGH 76% · MEDIUM 54% · LOW 15% | Cold start precision@5 | 0.16 (popularity: 0.12) |

Why these models won, with every number: [`docs/algorithm-rationale.md`](../docs/algorithm-rationale.md).

### The API

Every endpoint except `/health` needs the `X-Dewlane-Auth` signature (HMAC-SHA256 made with `ML_API_KEY`; the key itself is never sent):
`X-Dewlane-Auth: t=<unix seconds>,v1=<hex>` over `"<t>.<METHOD>.<path>?<query>.<sha256 of the body>"`.
An edited request stops matching and an old one is refused after 5 minutes. Errors use the Java API's shape:
`{ "error", "message", "status" }`. If the models are not trained yet the server still starts; `/health`
says why and the AI endpoints answer 503.

| Endpoint | Body / query | Answer |
|---|---|---|
| `GET /health` | | `UP`, models loaded?, data date, customers scored |
| `POST /predict-churn` | `{"user_ids": [1005]}`, `{}` (everyone with an order) or `{"risk_levels": ["HIGH"]}` | probability, HIGH/MEDIUM/LOW, top 3 reasons, highest risk first |
| `POST /get-recommendations` | `{"user_id": 1005, "k": 10}` | products with a score and the "because" product, `cold_start`, `source: live` |
| `GET /similar-items` | `?product_id=6760d1000000000000000104&k=8` | similar products in stock |
| `GET /model-metrics` | | the full churn + recommender scorecards (`metrics.json`) plus `test` = the chosen model's hidden-test scores |
| `POST /refresh` | | reload the models, rescore everyone |
| `POST /train` | | retrain both models in the background (202; 409 while one is running) |
| `GET /train/status` | | `idle`, `training`, `ready` (with how many seconds it took) or `failed` (with the error) |

### Who calls it (Phase 7)
Only the Java API (`apps/api`, `ml/MlClient`). It rescores everyone into MySQL `churn_predictions` every 6 hours
or when the admin presses **Rescore now** (`/refresh` then `/predict-churn`), and asks for recommendations and
similar items live while a shopper browses. If this server is off, the shop shows best sellers instead.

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
