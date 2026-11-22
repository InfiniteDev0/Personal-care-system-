"""
Builds the four Phase 6 lesson notebooks and runs them top to bottom, saving charts and numbers inside.

    cd ml
    .venv\Scripts\python notebooks\build_notebooks.py

Re-run it after `pnpm data:generate` + `pnpm ml:train` so the notebooks show the new numbers.
(To just read or play with them: `pnpm ml:notebook`, or open them in VS Code.)
"""
import sys
from pathlib import Path

import nbformat as nbf
from nbclient import NotebookClient

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent
OUT.mkdir(exist_ok=True)

SETUP = '''import sys
sys.path.insert(0, "..")                      # so we can import src/ from the ml folder
import warnings; warnings.filterwarnings("ignore")
import json
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from src import data_loader as dl, features as F

# Chart style (validated palette): sage = stayers / single series, plum = churners
SAGE, PLUM, INK, MUTED, GRID, SURFACE = "#3f8a5c", "#8a4fb0", "#0b0b0b", "#52514e", "#e6e4df", "#fcfcfb"
plt.rcParams.update({"figure.facecolor": SURFACE, "axes.facecolor": SURFACE, "axes.edgecolor": GRID,
                     "axes.labelcolor": MUTED, "xtick.color": MUTED, "ytick.color": MUTED, "text.color": INK,
                     "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True, "axes.grid.axis": "y",
                     "grid.color": GRID, "axes.axisbelow": True, "grid.linewidth": 0.8, "axes.titleweight": "bold", "axes.titlesize": 12,
                     "axes.titlelocation": "left", "font.size": 10, "figure.dpi": 110})
pd.set_option("display.width", 160)
data = dl.load_all()
print({name: len(table) for name, table in data.items()})'''


def md(s):
    return nbf.v4.new_markdown_cell(s.strip())


def code(s):
    return nbf.v4.new_code_cell(s.strip())


NOTEBOOKS = {
    "01_explore.ipynb": [
        md("""# Lesson 1 · Explore the shop's history

Before teaching a model anything, a good waiter **looks around the restaurant**: how many guests, how
often they come back, what they order. This notebook reads the practice data (Phase 5) from MySQL and
MongoDB into pandas DataFrames: spreadsheets that live in Python.

Run it after `pnpm data:generate`. Nothing here changes the databases."""),
        code(SETUP),
        md("""## 1. What is in the receipt book and the album?
Each row of `orders` is a checkout, each row of `events` is a click. Cancelled and refunded orders
are not sales, so we keep only the **paid statuses**."""),
        code('''paid = data["orders"][data["orders"]["status"].isin(dl.PAID_STATUSES)]
print(f"{len(data['customers'])} customers, {len(paid)} paid orders, KES {paid['total'].sum():,.0f} in sales")
print(f"average order: KES {paid['total'].mean():,.0f}")
data["orders"]["status"].value_counts().to_frame("orders")'''),
        md("## 2. Sales by month\nOne series, so one colour and no legend: the title names it."),
        code('''monthly = paid.set_index("created_at")["total"].resample("MS").sum()
fig, ax = plt.subplots(figsize=(9, 3.4))
ax.bar(monthly.index.strftime("%b %y"), monthly.values / 1e6, color=SAGE, width=0.6)
ax.set_title("Paid sales per month (KES millions)")
ax.set_ylabel("KES m")
plt.tight_layout(); plt.show()'''),
        md("""## 3. How often do customers come back?
Personal care runs out, so most buyers **come back**. The gap between a customer's orders is their rhythm,
and it becomes a churn feature in Lesson 2."""),
        code('''per_customer = paid.groupby("user_id").size()
gaps = paid.sort_values("created_at").groupby("user_id")["created_at"].diff().dt.days.dropna()
fig, axes = plt.subplots(1, 2, figsize=(10, 3.2))
axes[0].hist(per_customer, bins=range(1, per_customer.max() + 2), color=SAGE, rwidth=0.85)
axes[0].set_title("Paid orders per customer"); axes[0].set_xlabel("orders")
axes[1].hist(gaps.clip(upper=150), bins=30, color=SAGE, rwidth=0.85)
axes[1].set_title("Days between a customer's orders"); axes[1].set_xlabel("days (150 = 150 or more)")
plt.tight_layout(); plt.show()
print(f"median gap between orders: {gaps.median():.0f} days")'''),
        md("""## 4. The churn timeline
We choose a **cut-off** 60 days before the data ends. The model may only look at what happened before it;
whether a customer buys again in the 60 days after it is the answer it must predict
(see `docs/churn-definition.md`)."""),
        code('''cutoff = F.default_cutoff(data)
labels = F.build_labels(data, cutoff)
print(f"data ends {F.data_end(data):%Y-%m-%d}, cut-off {cutoff:%Y-%m-%d}")
print(f"{len(labels)} customers had bought before the cut-off; {labels.mean():.0%} did not buy again in the next 60 days")'''),
    ],
    "02_features.ipynb": [
        md("""# Lesson 2 · Turning customers into cards (features)

A model cannot read people, only numbers. So every customer becomes a **card** of 19 numbers, built
**only from what happened before the cut-off**: looking at later data would be like reading tomorrow's
newspaper to "predict" the weather (data leakage)."""),
        code(SETUP),
        code('''cutoff = F.default_cutoff(data)
table = F.training_table(data, cutoff)
print(f"{len(table)} cards, {table['churned'].mean():.0%} churned")
table.head()'''),
        md("""## 1. Do churners' cards look different?
For each feature we compare the **median** stayer with the median churner. Big differences are clues
the model can learn from."""),
        code('''summary = table.groupby("churned")[F.FEATURES].median().T
summary.columns = ["stayers (median)", "churners (median)"]
summary.round(2)'''),
        md("""## 2. Four clues side by side
Each line shows the **share** of its group at each value (stayers sage, churners plum), so the two groups
compare fairly even though there are more stayers than churners."""),
        code('''clues = [("days_since_last_visit", 120), ("visits_last_30", 12), ("recency_days", 150), ("refill_overdue", 8)]
fig, axes = plt.subplots(1, 4, figsize=(13, 3))
for ax, (col, cap) in zip(axes, clues):
    bins = np.linspace(0, cap, 25)
    for value, colour, name in [(0, SAGE, "stayers"), (1, PLUM, "churners")]:
        values = table.loc[table.churned == value, col].clip(upper=cap)
        ax.hist(values, bins=bins, weights=np.full(len(values), 100 / len(values)), histtype="step",
                color=colour, linewidth=2, label=name)
    ax.set_title(F.FEATURE_LABELS[col], fontsize=10)
axes[0].set_ylabel("% of the group")
axes[0].legend(frameon=False)
plt.tight_layout(); plt.show()'''),
        md("""## 3. The personal care clue: "refill overdue"
`usual_gap_days` is how often this customer usually orders; `refill_overdue` = days since the last order
÷ that gap. **2.0 means "twice as late as usual"**: their bottle should have run out long ago."""),
        code('''table.groupby("churned")[["usual_gap_days", "refill_overdue", "repeat_buy_share"]].median().round(2)'''),
        md("""## 4. Proving there is no leakage
Pretend a big order happens **after** the cut-off. If any card changes, a feature peeked at the future.
(`tests/test_features.py` runs this check automatically.)"""),
        code('''future = {k: v.copy() for k, v in data.items()}
someone = int(table.index[0])
extra = pd.DataFrame({"order_id": [-1], "user_id": [someone], "status": ["DELIVERED"], "total": [99999.0],
                      "created_at": [cutoff + pd.Timedelta(days=5)]})
future["orders"] = pd.concat([future["orders"], extra], ignore_index=True)
same = F.build_features(data, cutoff).equals(F.build_features(future, cutoff))
print("cards unchanged by a future order:", same)'''),
    ],
    "03_churn_model.ipynb": [
        md("""# Lesson 3 · Teaching the churn detector

Three contestants sit the same exam:

1. **A one-line rule**: "no order for more than X days = churner". Any real model must beat it.
2. **Logistic Regression**: adds up the clues with a weight each, then squashes the total into a 0-1 chance.
   Simple, fast, and it can explain itself.
3. **Random Forest**: 400 small decision trees that each vote.

We study on 75% of the cards and keep 25% **hidden** for the final test. The numbers below are the ones
`pnpm ml:train` saved in `models/metrics.json`."""),
        code(SETUP),
        code('''from sklearn.metrics import roc_curve
from sklearn.model_selection import train_test_split
from src import train_churn as T
metrics = json.loads(open("../models/metrics.json").read())["churn"]
scores = pd.DataFrame({name: r["test"] for name, r in metrics["results"].items()}).T
print(f"cut-off {metrics['cutoff']}, {metrics['customers']} customers, churn rate {metrics['churn_rate']:.0%}, chosen: {metrics['model']}")
scores'''),
        md("""## 1. ROC curves on the hidden test set
A ROC curve shows every trade-off between catching churners (up) and false alarms (right).
The further it bulges to the top-left, the better; the dashed diagonal is a coin toss."""),
        code('''table = F.training_table(data)
X, y = table[F.FEATURES], table["churned"].astype(int)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, stratify=y, random_state=T.SEED)
rule = T.RecencyRule().fit(X_tr, y_tr)
pipes = T.candidates()
pipes["random_forest"].set_params(model__n_jobs=1)          # one worker is plenty here (and keeps the output quiet)
models = {name: pipe.fit(X_tr, y_tr) for name, pipe in pipes.items()}
curves = [("Logistic Regression (chosen)", models["logistic_regression"].predict_proba(X_te)[:, 1], SAGE, "-"),
          ("Random Forest", models["random_forest"].predict_proba(X_te)[:, 1], PLUM, "-"),
          (f"Rule: >{rule.days} days", rule.score(X_te), MUTED, ":")]
fig, ax = plt.subplots(figsize=(5, 4.4))
for name, score, colour, style in curves:
    fpr, tpr, _ = roc_curve(y_te, score)
    ax.plot(fpr, tpr, color=colour, linestyle=style, linewidth=2, label=name)
ax.plot([0, 1], [0, 1], color=GRID, linestyle="--", linewidth=1)
ax.set_xlabel("false alarms (share of stayers flagged)"); ax.set_ylabel("churners caught")
ax.set_title("ROC curves, hidden test set"); ax.grid(axis="both"); ax.legend(frameon=False, loc="lower right")
plt.tight_layout(); plt.show()'''),
        md("""## 2. The four boxes (confusion matrix, threshold 0.5)
**Caught** churners, **missed** churners, **false alarms** (a discount wasted on someone who was staying)
and customers **correctly left alone**."""),
        code('''pd.DataFrame(metrics["results"][metrics["model"]]["confusion_test"], index=["customers"]).T'''),
        md("""## 3. From a probability to HIGH / MEDIUM / LOW
The admin doesn't want 0.73; they want a label. We use **HIGH ≥ 0.65, MEDIUM ≥ 0.35, else LOW**.
The check: customers labelled HIGH really should churn far more often than LOW ones."""),
        code('''rates = pd.Series(metrics["risk_level_churn_rate"])
fig, ax = plt.subplots(figsize=(5, 2.8))
ax.barh(rates.index[::-1], rates.values[::-1] * 100, color=SAGE, height=0.55)
for i, v in enumerate(rates.values[::-1]):
    ax.text(v * 100 + 1, i, f"{v:.0%}", va="center", color=INK)
ax.set_xlim(0, 100); ax.grid(axis="x"); ax.grid(axis="y", visible=False)
ax.set_title("Share who really churned, by risk level")
plt.tight_layout(); plt.show()'''),
        md("""## 4. "Why is this customer at risk?"
A what-if test: put one line of the card back to a **typical** customer's value and see how much the
risk drops. The lines that lower it most are the reasons the admin sees."""),
        code('''pipe = models["logistic_regression"]
risky = X_te.assign(p=pipe.predict_proba(X_te)[:, 1]).sort_values("p", ascending=False).head(1)
print(f"customer {risky.index[0]}: churn probability {risky['p'].iloc[0]:.0%}")
pd.DataFrame(T.reasons(pipe, risky[F.FEATURES], X_tr.median()))'''),
        md("## 5. Which clues matter most overall?"),
        code('''pd.DataFrame(metrics["importance"])[["label", "importance", "direction"]]'''),
    ],
    "04_recommender.ipynb": [
        md("""# Lesson 4 · The recommender ("Recommended For You")

Four ways to score a product for a customer, then one blend:

| Method | Idea |
|---|---|
| popularity | what sells most (the baseline) |
| collaborative | "customers who touched this also touched that" |
| content | products that are alike: type, skin/hair types, concerns, ingredients, price |
| **profile** | products that suit *your* skin type, hair type, concerns and favourite departments |
| hybrid | a weighted blend of all four, never suggesting what you own or what is sold out |

The exam is **time-based**: learn from everything up to 30 days ago, then check against what customers
really bought in the last 30 days."""),
        code(SETUP),
        code('''metrics = json.loads(open("../models/metrics.json").read())["recommender"]
print(f"exam split {metrics['split']}, {metrics['test_customers']} returning customers; blend chosen on a practice test: {metrics['blend']}")
pd.DataFrame(metrics["results"]).T'''),
        md("""## 1. Precision@5 for each method
Of the first 5 suggestions, the share the customer really went on to buy. One measure, one colour."""),
        code('''p5 = pd.Series({m: r["precision_at_5"] for m, r in metrics["results"].items()})
fig, ax = plt.subplots(figsize=(6, 3))
ax.barh(p5.index[::-1], p5.values[::-1], color=SAGE, height=0.55)
for i, v in enumerate(p5.values[::-1]):
    ax.text(v + 0.003, i, f"{v:.3f}", va="center", color=INK)
ax.grid(axis="x"); ax.grid(axis="y", visible=False)
ax.set_title("Precision@5 on the last 30 days")
plt.tight_layout(); plt.show()'''),
        md("""## 2. Brand-new customers (cold start)
With no clicks yet, collaborative filtering has nothing to go on. Their **profile** (skin, hair, concerns)
is what rescues them."""),
        code('''pd.DataFrame(metrics["cold_start_results"]).T'''),
        md("## 3. Look at real suggestions\nThe saved model, with the products' names and the customer's profile."),
        code('''import joblib
rec = joblib.load("../models/recommender.pkl")["recommender"]
names = data["products"].set_index("product_id")["name"]
customer = data["customers"].set_index("user_id").loc[1005]
print(f"{customer['name']}: skin {customer['skin_type']}, hair {customer['hair_type']}, concerns {customer['concerns']}, "
      f"likes {customer['preferred_categories']}")
print("already owns:", sorted(names[list(rec.owned.get(1005, []))]))
pd.DataFrame([{"suggestion": names[r["product_id"]], "score": r["score"],
               "because": names.get(r["because"], "-")} for r in rec.for_user(1005, k=5, explain=True)])'''),
        md("## 4. \"You may also like\" on a product page"),
        code('''serum = data["products"].set_index("slug").loc["hyaluronic-dew-drops", "product_id"]
pd.DataFrame([{"similar to Hyaluronic Dew Drops": names[s["product_id"]], "score": s["score"]}
              for s in rec.similar(serum, k=5)])'''),
    ],
}

for name, cells in NOTEBOOKS.items():
    nb = nbf.v4.new_notebook()
    nb.cells = cells
    nb.metadata["kernelspec"] = {"name": "python3", "display_name": "Python 3 (ml/.venv)", "language": "python"}
    NotebookClient(nb, timeout=600, kernel_name="python3", resources={"metadata": {"path": str(OUT)}}).execute()
    nbf.write(nb, OUT / name)
    print("built", name)
