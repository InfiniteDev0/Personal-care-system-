"""
Training the churn detector.

    pnpm ml:train            (trains both models)
    cd ml; .venv\\Scripts\\python -m src.train_churn      (this one only)

1. Build the cards (features at the cut-off) and the answers (churned in the 60 days after).
2. Split: 75% to study, 25% kept hidden for the final test (stratified: same churn share in both).
3. Baseline: a one-line rule ("no order for more than X days = churner"). Models must beat it.
4. Models: Logistic Regression and Random Forest, each in a Pipeline (scaling + model),
   compared with 5-fold cross-validation on the study set, then on the hidden test set.
5. Pick one, retrain it on all cards, and save it with its scorecard:
   models/churn_model.pkl and models/metrics.json.
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from . import data_loader as dl
from . import evaluate as ev
from . import features as F

SEED = 42
MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
VERSION = "churn-v1"

# Risk levels from the predicted churn probability (see notebooks/03_churn_model.ipynb)
RISK_THRESHOLDS = {"HIGH": 0.65, "MEDIUM": 0.35}


def risk_level(p: float, thresholds: dict = RISK_THRESHOLDS) -> str:
    return "HIGH" if p >= thresholds["HIGH"] else "MEDIUM" if p >= thresholds["MEDIUM"] else "LOW"


# ---- the baseline: one simple rule -----------------------------------------------------------

class RecencyRule:
    """'If they haven't ordered for more than X days, call them a churner.' X is learned from the study set."""

    def fit(self, X: pd.DataFrame, y: pd.Series):
        best = (-1.0, 30)
        for x in range(5, 181, 5):
            f1 = ev.churn_scores(y, (X["recency_days"] > x).astype(int), X["recency_days"])["f1"]
            if f1 > best[0]:
                best = (f1, x)
        self.days = best[1]
        return self

    def predict(self, X):
        return (X["recency_days"] > self.days).astype(int).to_numpy()

    def score(self, X):
        return X["recency_days"].to_numpy()          # older last order = riskier


def candidates() -> dict:
    """The two learners, each wrapped with scaling in a Pipeline."""
    return {
        "logistic_regression": Pipeline([
            ("scale", StandardScaler()),
            # C = how freely it may use big weights; small C = calmer, steadier weights
            ("model", LogisticRegression(max_iter=2000, C=0.05, random_state=SEED)),
        ]),
        "random_forest": Pipeline([
            ("scale", StandardScaler()),                 # trees don't need it, but one shape for every model
            ("model", RandomForestClassifier(n_estimators=400, min_samples_leaf=3, max_features="sqrt",
                                             random_state=SEED, n_jobs=-1)),
        ]),
    }


def reasons(pipeline: Pipeline, row: pd.DataFrame, typical: pd.Series, top: int = 3) -> list[dict]:
    """
    'Why did it flag this customer?' A what-if test that works for any model: put one line of
    their card back to a TYPICAL customer's value (the median) and see how much their risk drops.
    The lines that lower the risk the most are the reasons.
    """
    return reasons_many(pipeline, row, typical, top)[0]


def reasons_many(pipeline: Pipeline, rows: pd.DataFrame, typical: pd.Series, top: int = 3) -> list[list[dict]]:
    """The same what-if test for many customers at once (one big prediction instead of thousands)."""
    X = rows[F.FEATURES].to_numpy(dtype=float)
    n, m = X.shape
    if n == 0:
        return []
    base = pipeline.predict_proba(rows[F.FEATURES])[:, 1]
    trials = np.repeat(X, m, axis=0)                        # each customer copied once per feature
    trials[np.arange(n * m), np.tile(np.arange(m), n)] = np.tile(typical[F.FEATURES].to_numpy(dtype=float), n)
    drops = base[:, None] - pipeline.predict_proba(pd.DataFrame(trials, columns=F.FEATURES))[:, 1].reshape(n, m)
    out = []
    for r in range(n):
        order = np.argsort(drops[r])[::-1]
        out.append([{"feature": F.FEATURES[i], "label": F.FEATURE_LABELS[F.FEATURES[i]],
                     "value": round(float(X[r, i]), 2), "typical": round(float(typical[F.FEATURES[i]]), 2),
                     "risk_drop": round(float(drops[r, i]), 3)}
                    for i in order[:top] if drops[r, i] > 0.01])
    return out


def importance(pipeline: Pipeline, name: str) -> list[dict]:
    """Which card lines matter most overall (LR: size of the weight; RF: how much each line splits)."""
    model = pipeline.named_steps["model"]
    raw = np.abs(model.coef_[0]) if name == "logistic_regression" else model.feature_importances_
    sign = np.sign(model.coef_[0]) if name == "logistic_regression" else np.zeros(len(raw))
    share = raw / raw.sum()
    order = np.argsort(share)[::-1]
    return [{"feature": F.FEATURES[i], "label": F.FEATURE_LABELS[F.FEATURES[i]], "importance": round(float(share[i]), 4),
             "direction": "raises risk" if sign[i] > 0 else "lowers risk" if sign[i] < 0 else None} for i in order]


def main(data: dict | None = None):
    data = data if data is not None else dl.load_all()
    cutoff = F.default_cutoff(data)
    table = F.training_table(data, cutoff)
    X, y = table[F.FEATURES], table["churned"].astype(int)
    print(f"Churn cards: {len(table)} customers, {y.mean():.0%} churned (cut-off {cutoff.date()})")

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, stratify=y, random_state=SEED)
    folds = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    results = {}

    # ---- baseline --------------------------------------------------------------------------
    rule = RecencyRule().fit(X_train, y_train)
    results["baseline_recency_rule"] = {
        "description": f"churner if no order for more than {rule.days} days",
        "test": ev.churn_scores(y_test, rule.predict(X_test), rule.score(X_test)),
        "confusion_test": ev.confusion(y_test, rule.predict(X_test)),
    }

    # ---- models: 5-fold cross-validation on the study set, then the hidden test set -------
    for name, pipe in candidates().items():
        cv = cross_validate(pipe, X_train, y_train, cv=folds, scoring=ev.CHURN_METRICS)
        pipe.fit(X_train, y_train)
        proba = pipe.predict_proba(X_test)[:, 1]
        results[name] = {
            "cv_mean": {m: round(float(cv[f"test_{m}"].mean()), 4) for m in ev.CHURN_METRICS},
            "cv_std": {m: round(float(cv[f"test_{m}"].std()), 4) for m in ev.CHURN_METRICS},
            "test": ev.churn_scores(y_test, (proba >= 0.5).astype(int), proba) | ev.calibration(y_test, proba),
            "confusion_test": ev.confusion(y_test, (proba >= 0.5).astype(int)),
        }

    # ---- pick: best cross-validated ROC-AUC; if within 0.01, the simpler, explainable one ---
    lr, rf = results["logistic_regression"]["cv_mean"]["roc_auc"], results["random_forest"]["cv_mean"]["roc_auc"]
    chosen = "logistic_regression" if lr >= rf - 0.01 else "random_forest"

    for name, r in results.items():
        line = f"  {name:22} test: " + "  ".join(f"{k} {v:.3f}" for k, v in r["test"].items())
        if "cv_mean" in r:
            line += f"   | CV roc_auc {r['cv_mean']['roc_auc']:.3f} +/- {r['cv_std']['roc_auc']:.3f}"
        print(line)
    print(f"  Baseline rule: {results['baseline_recency_rule']['description']}.  Chosen: {chosen}")

    # ---- retrain the chosen one on ALL cards, then save it ---------------------------------
    final = candidates()[chosen].fit(X, y)
    MODELS_DIR.mkdir(exist_ok=True)
    trained_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    joblib.dump({"pipeline": final, "features": F.FEATURES, "thresholds": RISK_THRESHOLDS, "version": VERSION,
                 "typical": X.median(), "model": chosen, "trained_at": trained_at, "cutoff": str(cutoff.date())},
                MODELS_DIR / "churn_model.pkl")

    proba_all = final.predict_proba(X)[:, 1]
    levels = pd.Series([risk_level(p) for p in proba_all])
    metrics_path = MODELS_DIR / "metrics.json"
    metrics = json.loads(metrics_path.read_text()) if metrics_path.exists() else {}
    metrics["churn"] = {
        "version": VERSION, "trained_at": trained_at, "model": chosen, "cutoff": str(cutoff.date()),
        "window_days": F.CHURN_WINDOW_DAYS, "customers": int(len(table)), "churn_rate": round(float(y.mean()), 4),
        "test_customers": int(len(y_test)), "features": F.FEATURES, "risk_thresholds": RISK_THRESHOLDS,
        "risk_level_churn_rate": {lvl: round(float(y.to_numpy()[levels == lvl].mean()), 4)
                                  for lvl in ("HIGH", "MEDIUM", "LOW") if (levels == lvl).any()},
        "importance": importance(final, chosen)[:10], "results": results,
    }
    metrics_path.write_text(json.dumps(metrics, indent=2))
    print(f"  Saved models/churn_model.pkl and metrics.json")
    return metrics["churn"]


if __name__ == "__main__":
    main()
