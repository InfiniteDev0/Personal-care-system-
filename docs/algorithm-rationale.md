# Algorithm rationale

Why Dewlane's two AI models work the way they do, with the numbers that justify each choice.
All numbers come from `ml/models/metrics.json`, written by `pnpm ml:train` on the seed-42 practice data
(500 customers, 3,582 orders, ~65,000 clicks), final training run of **23 Nov 2026**.
The lesson notebooks in `ml/notebooks/` show every step.

> The practice history always ends *today*, so a new `pnpm data:generate` shifts these numbers by a few
> points. The choices below held on every run.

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
| **Baseline rule** | "no order for more than X days = churner", X learned from the training set (X = 15) | any model must beat the obvious rule |
| **Logistic Regression** (C = 0.05, scaled inputs) | adds up the features with a weight each, squashes the total into a 0–1 probability | simple, fast, explainable, hard to over-fit on 350 customers |
| **Random Forest** (400 trees, min 3 per leaf) | many decision trees vote | catches non-linear patterns and interactions |

Method: a stratified 75/25 split (262 to learn, 88 hidden), 5-fold cross-validation on the 75%, then the
hidden 25% once. **The winner is chosen on cross-validation only**; the hidden set is the final exam, opened
once, never used to pick. The chosen model is retrained on all 350 customers and saved.

### 1.4 Results (hidden test set, 88 customers, threshold 0.5)

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | CV ROC-AUC |
|---|---|---|---|---|---|---|
| Baseline rule (> 15 days) | 0.602 | 0.500 | **0.886** | 0.639 | 0.807 | – |
| **Logistic Regression** ✅ | 0.784 | **0.711** | 0.771 | 0.740 | **0.849** | **0.780 ± 0.089** |
| Random Forest | **0.795** | 0.698 | 0.857 | **0.769** | 0.838 | 0.769 ± 0.083 |

Confusion matrix (Logistic Regression): 27 churners caught, 8 missed, 11 false alarms, 42 correctly left alone.

**Why Logistic Regression.** It has the best cross-validated ROC-AUC (0.780 vs 0.769), the score used to
choose, and the best ROC-AUC and precision on the hidden set too. On this run Random Forest answered two more
hidden customers correctly (accuracy 0.795 vs 0.784), but with 88 customers that is a gap of 1 customer in 88,
well inside the ± spread, and on earlier runs it went the other way (0.708 vs 0.719). Switching models
because of one exam would be choosing on the test set. Logistic Regression also explains itself: each feature
has one weight, so the admin's "why?" reasons are trustworthy. The rule catches the most churners
(recall 0.89) only by flagging almost everyone (precision 0.50): it would send a discount to every customer
who skipped two weeks.

Two more marks, because the admin reads the risk *percentage*, not just the order: **PR-AUC 0.786** (how clean
the top of the risk list is; guessing would score the churn rate, 0.40) and **Brier score 0.158** (the average
squared gap between the predicted chance and what happened; 0.25 = always saying 50%). Random Forest: 0.750 and 0.160.

### 1.5 From probability to HIGH / MEDIUM / LOW
HIGH ≥ 0.65, MEDIUM ≥ 0.35, LOW below. Checked on all 350 customers: the share who really churned is
**76% for HIGH, 54% for MEDIUM, 15% for LOW**, so the labels mean what they say. HIGH is where a retention
discount is worth its cost; MEDIUM is "keep an eye on them".

### 1.6 "Why is this customer at risk?"
For each flagged customer we run a **what-if test**: set one feature back to a typical customer's value
(the median) and measure how much the risk drops. The three biggest drops are the reasons the admin sees,
e.g. *"Days since last visit: 154 (typical 12)"*. It works for any model and needs no extra library.
The strongest signals overall (share of the model's total weight): usual days between orders (12%),
products viewed in the last 30 days (11%, more views = safer), days as a customer (9%), visits in the
last 30 days (9%) and the share of re-bought products (9%).

### 1.7 Limits
- 350 labelled customers is small: scores move by a few points between runs (that is what the ± shows).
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
compared on a **practice test** (learn before 2026-09-24, check 2026-09-24 → 2026-10-24):

| Blend (collab / content / profile / popularity) | Precision@5 | Recall@10 |
|---|---|---|
| 0.45 / 0.20 / 0.25 / 0.10 | 0.175 | 0.776 |
| 0.60 / 0.20 / 0.10 / 0.10 | 0.153 | 0.743 |
| **0.35 / 0.15 / 0.40 / 0.10** ✅ | **0.177** | 0.776 |
| 0.30 / 0.30 / 0.30 / 0.10 | 0.173 | 0.774 |
| 0.50 / 0.00 / 0.30 / 0.20 | 0.159 | **0.781** |
| 0.70 / 0.30 / 0.00 / 0.00 (no profile) | 0.153 | 0.733 |

Every blend that gives the profile a real share beats the one without it.

### 2.5 Results: the real exam
Learn before **2026-10-24**, check the last 30 days, on the 141 returning customers who bought something new.

| Method | Precision@5 | Precision@10 | Recall@10 | Hit rate@10 |
|---|---|---|---|---|
| Random | 0.050 | 0.063 | 0.440 | 0.546 |
| Popularity | 0.116 | 0.099 | 0.664 | 0.738 |
| Collaborative | 0.108 | 0.103 | 0.705 | 0.780 |
| Content | 0.122 | 0.101 | 0.718 | 0.801 |
| Profile | 0.167 | 0.120 | 0.815 | 0.865 |
| **Hybrid** ✅ | **0.175** | **0.122** | **0.838** | **0.887** |

**Two more marks.** NDCG@10 counts a real buy in first place more than one in tenth: hybrid **0.515**, profile 0.506,
content 0.376, popularity 0.349, collaborative 0.340, random 0.199. Shelf coverage, the share of the 26 products
that appear in anyone's top 10: hybrid and profile reach all of them (1.00), popularity only 0.85.

**Cold start** (33 brand-new customers): hybrid precision@5 **0.164** against popularity's 0.115, but a hit
rate@10 of 0.697 against popularity's 0.758. With almost no history, the best sellers cast a wider net while
the profile puts better guesses at the very top. The shop shows the top 8, so precision at the top matters most.

**Reading the numbers.** Hybrid's precision@5 is 3.5× random and 1.5× popularity; 89% of customers get at
least one product they really went on to buy in their top 10. Collaborative filtering alone is *below*
popularity at the top: with 26 products and a few hundred customers, "people like you" is a weak signal. The
personal care profile is what makes the difference; that is why it carries the largest weight.

### 2.6 "You may also like"
On a product page: 0.5 × collaborative + 0.5 × content similarity, with the same shop rules.

### 2.7 Limits
- With 26 products, precision@10 has a low ceiling: most customers buy 1–2 new products a month.
- Profiles come from the sign-up form; 20% of customers leave them empty, and then the hybrid leans on behaviour.

---

## 3. Serving (FastAPI, port 8002)
Both models are trained offline (`pnpm ml:train`) and saved as `.pkl`. The server loads them once at
startup and scores every customer (453 customers in well under a second); recommendations read the customer's
latest clicks, orders and profile live (~0.15 s). Only the Java API can call it: every request carries an
HMAC signature made with `ML_API_KEY` (the key itself never travels) and expires after 5 minutes.
The admin can **retrain** from Model health; it runs on a worker thread while the old models keep answering,
and each run adds a row to the training history (MySQL `model_metrics`).
