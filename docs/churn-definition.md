# Churn: the definition we use

**Churn** = a customer who used to buy from Dewlane and has stopped.
To turn that into something a model can learn, we fix three things: a cut-off date, a waiting window,
and who counts.

## The timeline

```
 first day of history                cut-off (T)                    today
 ─────────────●────────────────────────────●───────────────────────────●──►
              │◄──── what the model may SEE ────►│◄── what it must PREDICT ──►│
                   (orders, clicks, devices,          60 days: did they buy
                    hearts, reviews, profile)           again or not?
```

| Thing | Value |
|---|---|
| **Cut-off date T** | the start of the day 60 days before the data ends (currently **2026-09-23**) |
| **Outcome window** | the 60 days after T: `[T, T + 60 days)` |
| **Who counts (eligible)** | customers who signed up before T **and** made at least one paid purchase before T |
| **Churned = 1** | no paid purchase in the outcome window |
| **Stayed = 0** | at least one paid purchase in the outcome window |
| **"Paid purchase"** | an order whose status is PAID, PROCESSING, SHIPPED or DELIVERED (cancelled and refunded orders don't count) |

New customers who joined after T, and people who never bought before T, are left out: you can't stop
buying if you never started.

**Why 60 days?** Personal care runs out. Our customers' median gap between orders is about 3 weeks and
most bottles last 30–75 days, so two months without any order means the routine has moved to another shop.

With the current practice data (seed 42, generated 23 Nov 2026): **350 eligible customers, 40% churned** (141 of 350).

## The golden rule: no data leakage

> **Data leakage** is like getting tomorrow's newspaper while being asked to predict tomorrow's weather.
> You'd look brilliant in class and be useless in real life.

So every **feature** (input) is computed **only from things that happened before T**:

| ✅ Allowed (before T) | ❌ Not allowed (leaks the answer) |
|---|---|
| days since last order **as of T** | `users.last_login_at` (it keeps updating after T) |
| orders, money, visits, views, bag adds before T | counts or totals that include anything after T |
| the customer's usual gap between orders before T, how overdue they are at T | product ratings recalculated with later reviews |
| tenure at T, devices seen before T, age | the persona file (`ml/data/generated/personas.csv`): it's the answer key, for checking only |

`ml/src/features.py` cuts every table at T as its very first step, and `ml/tests/test_features.py`
proves it: adding orders, clicks, devices, hearts, reviews and a login **after** T must not change a
single card.

## How it is used

- **Phase 6 (training):** features from before T, labels from the 60 days after T. Train on 75% of the
  customers, test on the 25% the model has never seen, and report Accuracy, Precision, Recall, F1 and
  ROC-AUC (`docs/algorithm-rationale.md`).
- **Live (Phase 7):** the same features computed up to **now**, predicting the next 60 days. The Java API saves
  every customer's score in MySQL `churn_predictions` every 6 hours (or on **Rescore now**). The admin sees each
  customer's risk as **HIGH (≥ 0.65) / MEDIUM (≥ 0.35) / LOW** with the top three reasons, and can send a
  `CARE-` retention code.
- **The dashboard's churn rate** is the same definition looking backwards: of the customers who had bought before
  60 days ago, the share with no paid order since (≈ 40 % on the practice data, matching the training labels).

## Where the pattern comes from

The practice-data generator gives about a quarter of customers a hidden "fader" card: they visit less
and less during the 1–4 months before T and stop after it. One in five faders surprises us and comes
back, and some ordinary customers go quiet by chance. The model never sees the cards; it has to
recognise the slowing-down behaviour from the clickstream and orders, just as it would with real customers.
