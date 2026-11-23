# Algorithm rationale

Why Dewlane's two AI models work the way they do, with the numbers that justify each choice.
All numbers come from `ml/models/metrics.json`, written by `pnpm ml:train` on the seed-42 practice data
(500 customers, 3,588 orders, ~66,000 clicks). The lesson notebooks in `ml/notebooks/` show every step.

> The practice history always ends *today*, so every `pnpm data:generate` shifts these numbers by a few
> points (the choices stay the same). The tables are refreshed from the final run before submission.

---

## 1. Churn prediction

### 1.1 The question
"Will this customer place **no** paid order in the next 60 days?" A yes/no (binary classification)
question. The exact definition and the leakage rules are in [`churn-definition.md`](churn-definition.md).

### 1.2 The features (19 numbers per customer)

| Group | Features | Why they belong |
|---|---|---|
| Recency & value | days since last order, average order value | classic RFM: recent buyers come back |
| Momentum | orders in the last 30 days / the 30 before; visits in the last 30 / the 30 before; days since last visit; products viewed in the last 30 days | a fading customer visits less **before** they stop buying |
| Intent | bag adds, share of bags abandoned, wishlist size | interest that has not turned into orders |
| **Personal care rhythm** | usual days between orders, **refill overdue** (= days since last order ÷ usual gap), share of re-bought products, departments bought from | bottles run out: a customer "3 times overdue" for a refill has probably switched shops |
| Who they are | tenure, devices used, reviews written, age | context |

**Left out on purpose.** Number of orders, total spent and visit trend were in the first version. They
repeat other lines (total spent ≈ orders × average order; trend = this month − last month). With such
"twins", Logistic Regression splits the credit in odd ways, e.g. it said *more orders = more risk*, which
would confuse an admin reading the reasons. Removing them changed the cross-validated ROC-AUC from
0.785 to **0.786** (no loss) and made every reason read sensibly.

### 1.3 The contestants

| Model | How it decides | Why try it |
|---|---|---|
| **Baseline rule** | "no order for more than X days = churner", X learned from the training set (X = 10) | any model must beat the obvious rule |
| **Logistic Regression** (C = 0.05, scaled inputs) | adds up the features with a weight each, squashes the total into a 0–1 probability | simple, fast, explainable, hard to over-fit on 354 customers |
| **Random Forest** (400 trees, min 3 per leaf) | many decision trees vote | catches non-linear patterns and interactions |

Method: a stratified 75/25 split (265 to learn, 89 hidden), 5-fold cross-validation on the 75%, then the
hidden 25% once. The chosen model is retrained on all 354 customers and saved.

### 1.4 Results (hidden test set, 89 customers, threshold 0.5)

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | CV ROC-AUC |
|---|---|---|---|---|---|---|
| Baseline rule (> 10 days) | 0.539 | 0.471 | **0.892** | 0.617 | 0.728 | – |
| **Logistic Regression** ✅ | **0.719** | **0.700** | 0.568 | **0.627** | **0.771** | **0.786 ± 0.048** |
| Random Forest | 0.708 | 0.677 | 0.568 | 0.618 | 0.768 | 0.755 ± 0.067 |

Confusion matrix (Logistic Regression): 21 churners caught, 16 missed, 9 false alarms, 43 correctly left alone.

**Why Logistic Regression.** It has the best cross-validated ROC-AUC (0.786 vs 0.755) with a smaller spread,
the best accuracy and precision on the hidden set, and it is explainable. The rule catches more churners
(recall 0.89) only by flagging almost everyone (precision 0.47): it would send a discount to every customer
who skipped a week and a half.

### 1.5 From probability to HIGH / MEDIUM / LOW
HIGH ≥ 0.65, MEDIUM ≥ 0.35, LOW below. Checked on all 354 customers: the share who really churned is
**78% for HIGH, 52% for MEDIUM, 16% for LOW**, so the labels mean what they say. HIGH is where a retention
discount is worth its cost; MEDIUM is "keep an eye on them".

### 1.6 "Why is this customer at risk?"
For each flagged customer we run a **what-if test**: set one feature back to a typical customer's value
(the median) and measure how much the risk drops. The three biggest drops are the reasons the admin sees,
e.g. *"Days since last visit: 154 (typical 12)"*. It works for any model and needs no extra library.
The strongest signals overall: visits in the last 30 days and the 30 before (fewer = riskier), days since
the last visit, and products viewed recently.

### 1.7 Limits
- 354 labelled customers is small: scores move by a few points between runs (that is what the ± shows).
- The data is simulated; on real data the same pipeline should be retrained and re-checked.
- Reasons explain the model, not the customer's mind: they say *what changed*, not *why*.

---

## 2. Recommendations

### 2.1 The question
"Which products, that this customer does **not** already own, are they most likely to buy next?"
Re-buys of a finished bottle are left out: "Recommended For You" is for **discovering** products.

### 2.2 The signals
Every view (weight 1), heart (3), bag add (4) and purchase (5) adds to a customer–product **strength**,
squashed with log(1 + x) so ten views of one product don't drown out everything else.

### 2.3 The four methods and the blend

| Method | Idea | Strength | Weakness |
|---|---|---|---|
| Popularity | what sells most | always works | the same for everyone |
| Collaborative (item–item cosine) | "customers who touched this also touched that" | finds non-obvious pairs | needs history; only 26 products to learn from |
| Content (TF-IDF × price closeness) | products that are alike: type, skin/hair types, concerns, ingredients, flags, price | works for brand-new products | can only suggest more of the same |
| **Profile** | how well a product suits the customer's skin type, hair type, concerns and favourite departments | works from the sign-up form, even with no clicks | ignores what they actually do |
| **Hybrid** | 0.35 collaborative + 0.15 content + **0.40 profile** + 0.10 popularity | combines all four | – |

Customers with fewer than 3 signals are **cold start**: 0.6 profile + 0.3 popularity + 0.1 content.

**Shop rules** (applied after scoring): never suggest something the customer bought, never a hidden
(non-LIVE) or sold-out product.

### 2.4 How the blend was chosen (without cheating)
The exam is **time-based**, like real life: learn from everything before a date, then check against what
customers really bought after it. Choosing weights on the final exam would be cheating, so six blends were
compared on a **practice test** (learn before 2026-09-23, check 2026-09-23 → 2026-10-23, 98 customers):

| Blend (collab / content / profile / popularity) | Precision@5 | Recall@10 |
|---|---|---|
| 0.45 / 0.20 / 0.25 / 0.10 | 0.163 | 0.733 |
| 0.60 / 0.20 / 0.10 / 0.10 | 0.147 | 0.721 |
| **0.35 / 0.15 / 0.40 / 0.10** ✅ | **0.174** | **0.757** |
| 0.30 / 0.30 / 0.30 / 0.10 | 0.174 | 0.730 |
| 0.50 / 0.00 / 0.30 / 0.20 | 0.153 | 0.725 |
| 0.70 / 0.30 / 0.00 / 0.00 (no profile) | 0.122 | 0.670 |

### 2.5 Results: the real exam
Learn before **2026-10-23**, check the last 30 days, on the 134 returning customers who bought something new.

| Method | Precision@5 | Precision@10 | Recall@10 | Hit rate@10 |
|---|---|---|---|---|
| Random | 0.073 | 0.078 | 0.471 | 0.575 |
| Popularity | 0.124 | 0.108 | 0.670 | 0.791 |
| Collaborative | 0.106 | 0.099 | 0.621 | 0.754 |
| Content | 0.128 | 0.107 | 0.669 | 0.806 |
| Profile | 0.187 | 0.129 | 0.768 | 0.851 |
| **Hybrid** ✅ | **0.193** | **0.131** | **0.802** | **0.888** |

**Cold start** (24 brand-new customers): hybrid precision@5 **0.250**, hit rate@10 **0.958**, against
popularity's 0.133 / 0.833.

**Reading the numbers.** Hybrid's precision@5 is 2.6× random and 1.6× popularity; 89% of customers get at
least one product they really went on to buy in their top 10. Collaborative filtering alone is *below*
popularity: with 26 products and a few hundred customers, "people like you" is a weak signal. The
personal care profile is what makes the difference; that is why it carries the largest weight.

### 2.6 "You may also like"
On a product page: 0.5 × collaborative + 0.5 × content similarity, with the same shop rules.

### 2.7 Limits
- With 26 products, precision@10 has a low ceiling: most customers buy 1–2 new products a month.
- Profiles come from the sign-up form; 20% of customers leave them empty, and then the hybrid leans on behaviour.

---

## 3. Serving (FastAPI, port 8002)
Both models are trained offline (`pnpm ml:train`) and saved as `.pkl`. The server loads them once at
startup and scores every customer (about 0.1 s for 439 customers); recommendations read the customer's
latest clicks, orders and profile live (~0.15 s). Only the Java API holds the `X-API-Key`.
