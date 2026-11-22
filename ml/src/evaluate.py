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

Recommendations: precision@k, recall@k and hit rate@k.
"""
import numpy as np
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score, recall_score,
                             roc_auc_score)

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


def mean(values) -> float:
    values = list(values)
    return round(float(np.mean(values)), 4) if values else 0.0
