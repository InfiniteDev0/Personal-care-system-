"""
Training and marking the recommender.

    pnpm ml:train            (trains both models)
    cd ml; .venv\\Scripts\\python -m src.train_recommender     (this one only)

The exam is TIME-BASED, like real life: the model only sees what happened up to 30 days before
the data ends, then we check whether it suggested the products each customer really went on to
buy in those last 30 days. (Shuffling at random would let it peek at the future.)

  1. practice test  learn before (split - 30 days), check on the 30 days before the split:
                    pick the blend weights here (never on the real exam)
  2. real exam      learn before the split, check on the last 30 days, every method side by side
  3. save           retrain the hybrid on ALL the data -> models/recommender.pkl

  precision@5 / @10  of the first 5 / 10 suggestions, the share the customer really bought
  recall@10          of what they bought, the share that was in the first 10 suggestions
  hit rate@10        the share of customers with at least one right guess in their 10

Re-buys don't count: "Recommended For You" is for discovering NEW products, so we never suggest
something the customer already owns (their refills are a different shelf).
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from . import data_loader as dl
from . import evaluate as ev
from . import features as F
from . import recommender as R
from .recommender import Recommender, bought, interactions, profiles

SEED = 42
HOLDOUT_DAYS = 30
MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
VERSION = "recommender-v1"
METHODS = ["random", *R.METHODS]

# Blends tried on the practice test (collaborative, content, profile, popularity)
BLEND_GRID = [
    {"collaborative": 0.45, "content": 0.2, "profile": 0.25, "popularity": 0.1},
    {"collaborative": 0.6, "content": 0.2, "profile": 0.1, "popularity": 0.1},
    {"collaborative": 0.35, "content": 0.15, "profile": 0.4, "popularity": 0.1},
    {"collaborative": 0.3, "content": 0.3, "profile": 0.3, "popularity": 0.1},
    {"collaborative": 0.5, "content": 0.0, "profile": 0.3, "popularity": 0.2},
    {"collaborative": 0.7, "content": 0.3, "profile": 0.0, "popularity": 0.0},
]


def exam(data: dict, start: pd.Timestamp, end: pd.Timestamp | None = None) -> dict:
    """The answer sheet: for each customer, the NEW products they bought in [start, end)."""
    oi = data["order_items"]
    oi = oi[oi["status"].isin(dl.PAID_STATUSES) & (oi["created_at"] >= start)]
    if end is not None:
        oi = oi[oi["created_at"] < end]
    owned = bought(data, start)
    answers = {}
    for u, g in oi.groupby("user_id"):
        new = set(g["product_id"]) - owned.get(int(u), set())
        if new:
            answers[int(u)] = new
    return answers


def evaluate(model: Recommender, answers: dict, users: list, methods=METHODS) -> dict:
    rng = np.random.default_rng(SEED)
    results = {}
    for method in methods:
        p5, p10, r10, hit, ndcg = [], [], [], [], []
        seen = set()                                  # every product that made anyone's top 10
        for u in users:
            owned = model.owned.get(u, set())
            if method == "random":
                pool = [p for p in model.product_ids if p not in owned]
                recs = list(rng.permutation(pool)[:10])
            else:
                recs = model.recommend(model.histories.get(u, {}), owned, k=10, method=method,
                                       profile=model.profiles.get(u))
            rel = answers[u]
            p5.append(ev.precision_at_k(recs, rel, 5))
            p10.append(ev.precision_at_k(recs, rel, 10))
            r10.append(ev.recall_at_k(recs, rel, 10))
            hit.append(float(bool(set(recs[:10]) & rel)))
            ndcg.append(ev.ndcg_at_k(recs, rel, 10))
            seen.update(recs[:10])
        results[method] = {"precision_at_5": ev.mean(p5), "precision_at_10": ev.mean(p10),
                           "recall_at_10": ev.mean(r10), "hit_rate_at_10": ev.mean(hit),
                           "ndcg_at_10": ev.mean(ndcg), "coverage": round(len(seen) / max(len(model.product_ids), 1), 4)}
    return results


def _fit(data: dict, before: pd.Timestamp | None, profs: dict) -> Recommender:
    return Recommender().fit(data["products"], interactions(data, before), bought(data, before), profs)


def _print(title: str, results: dict):
    print(title)
    for name, r in results.items():
        print(f"    {name:14} " + "  ".join(f"{k} {v:.3f}" for k, v in r.items()))


def main(data: dict | None = None):
    data = data if data is not None else dl.load_all()
    end = F.data_end(data)
    split = end.normalize() - pd.Timedelta(days=HOLDOUT_DAYS)
    practice = split - pd.Timedelta(days=HOLDOUT_DAYS)
    profs = profiles(data["customers"])

    # ---- 1. practice test: choose the blend -------------------------------------------------
    model = _fit(data, practice, profs)
    answers = exam(data, practice, split)
    warm = [u for u in answers if u in model.histories]
    tried = []
    for blend in BLEND_GRID:
        model.blend = dict(blend)
        tried.append({"blend": dict(blend), **evaluate(model, answers, warm, ["hybrid"])["hybrid"]})
    best = max(tried, key=lambda t: (t["precision_at_5"], t["recall_at_10"]))
    print(f"Practice test ({practice.date()} -> {split.date()}, {len(warm)} customers): best blend {best['blend']}")

    # ---- 2. the real exam: learn before the split, mark against what was bought after --------
    model = _fit(data, split, profs)
    model.blend = dict(best["blend"])
    answers = exam(data, split)
    warm = [u for u in answers if u in model.histories]
    cold = [u for u in answers if u not in model.histories]
    results = evaluate(model, answers, warm)
    _print(f"Exam: learn before {split.date()}, test on {len(warm)} returning customers who bought something new "
           f"in the last {HOLDOUT_DAYS} days", results)
    # brand-new customers: no history, so only popularity and their profile can help
    cold_results = evaluate(model, answers, cold, ["random", "popularity", "profile", "hybrid"]) if cold else {}
    if cold:
        _print(f"Cold start ({len(cold)} brand-new customers):", cold_results)

    # ---- 3. retrain on everything and save ----------------------------------------------------
    final = _fit(data, None, profs)
    final.blend = dict(best["blend"])
    MODELS_DIR.mkdir(exist_ok=True)
    trained_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    joblib.dump({"recommender": final, "version": VERSION, "trained_at": trained_at,
                 "weights": R.WEIGHTS, "blend": final.blend}, MODELS_DIR / "recommender.pkl")

    metrics_path = MODELS_DIR / "metrics.json"
    metrics = json.loads(metrics_path.read_text()) if metrics_path.exists() else {}
    metrics["recommender"] = {
        "version": VERSION, "trained_at": trained_at, "model": "hybrid", "holdout_days": HOLDOUT_DAYS,
        "split": str(split.date()), "test_customers": len(warm), "products": len(final.product_ids),
        "signal_weights": R.WEIGHTS, "blend": final.blend, "blends_tried": tried, "results": results,
        "cold_start_customers": len(cold), "cold_start_results": cold_results,
    }
    metrics_path.write_text(json.dumps(metrics, indent=2))
    print("  Saved models/recommender.pkl and metrics.json")
    return metrics["recommender"]


if __name__ == "__main__":
    main()
