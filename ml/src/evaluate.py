"""
The scorecards. Every model is marked the same way.

Churn (yes/no), with "churned" as the thing we are trying to catch:
  accuracy   how many guesses were right overall
  precision  of the customers we FLAGGED as churners, how many really churned
             (low precision = discount codes wasted on people who were staying anyway)
  recall     of the customers who REALLY churned, how many we caught
             (low recall = customers lost without anyone noticing)
  f1         one number balancing precision and recall
  roc_auc    pick one churner and one stayer at random: how often does the model give the
             churner the higher risk? (0.5 = coin toss, 1.0 = perfect)

Two more for churn, because the admin reads the risk PERCENT, not just who is above whom:
  pr_auc     average precision over every cut-off: is the top of the risk list really leavers?
             (a coin toss scores the churn rate here, not 0.5)
  brier      mean squared gap between the predicted chance and what happened; 0 = perfect,
             0.25 = always saying "50%". Low means "70% risk" really behaves like 70%.

Recommendations: precision@k, recall@k and hit rate@k, plus
  ndcg@k     a real buy in 1st place counts more than one in 10th (1 = every buy at the top)
  coverage   share of the shelf that turns up in anyone's top 10: a model that only ever
             shows the same five best sellers looks fine on precision but scores low here
"""
import numpy as np
from sklearn.metrics import (accuracy_score, average_precision_score, brier_score_loss, confusion_matrix,
                             f1_score, precision_score, recall_score, roc_auc_score)

CHURN_METRICS = ["accuracy", "precision", "recall", "f1", "roc_auc"]


def churn_scores(y_true, y_pred, y_score) -> dict:
    """All five marks, rounded for reading."""
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_score)), 4),
    }


def calibration(y_true, proba) -> dict:
    """PR-AUC and Brier: only for real models (the recency rule gives a ranking, not a chance)."""
    return {"pr_auc": round(float(average_precision_score(y_true, proba)), 4),
            "brier": round(float(brier_score_loss(y_true, proba)), 4)}


def confusion(y_true, y_pred) -> dict:
    """The four boxes: who we caught, who we missed, who we bothered for nothing."""
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return {"true_positive": int(tp), "false_negative": int(fn), "false_positive": int(fp), "true_negative": int(tn)}


def precision_at_k(recommended: list, relevant: set, k: int) -> float:
    """Of the first k suggestions, the share the customer really went on to buy."""
    return len(set(recommended[:k]) & relevant) / k if k else 0.0


def recall_at_k(recommended: list, relevant: set, k: int) -> float:
    """Of everything the customer went on to buy, the share that appeared in the first k suggestions."""
    return len(set(recommended[:k]) & relevant) / len(relevant) if relevant else 0.0


def ndcg_at_k(recommended: list, relevant: set, k: int) -> float:
    """Discounted gain of the real buys in the top k, divided by the best order possible."""
    discount = 1 / np.log2(np.arange(2, k + 2))
    got = sum(discount[i] for i, p in enumerate(recommended[:k]) if p in relevant)
    ideal = discount[:min(len(relevant), k)].sum()
    return float(got / ideal) if ideal else 0.0


def mean(values) -> float:
    values = list(values)
    return round(float(np.mean(values)), 4) if values else 0.0
