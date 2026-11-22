"""
The churn model's promises:

  * risk levels follow the agreed lines (HIGH >= 0.65, MEDIUM >= 0.35, else LOW)
  * the saved model beats the one-line baseline on the hidden test set
  * HIGH-risk customers really churn more often than LOW-risk ones
  * the batch "why?" gives the same answer as the one-customer "why?"
"""
import json

import pytest

from src import features as F
from src import train_churn as T

from .conftest import MODELS


@pytest.mark.parametrize("p, level", [(0.0, "LOW"), (0.349, "LOW"), (0.35, "MEDIUM"), (0.649, "MEDIUM"),
                                      (0.65, "HIGH"), (1.0, "HIGH")])
def test_risk_level_lines(p, level):
    assert T.risk_level(p) == level


def test_saved_model_beats_the_baseline(trained):
    churn = json.loads((MODELS / "metrics.json").read_text())["churn"]
    chosen = churn["results"][churn["model"]]["test"]
    baseline = churn["results"]["baseline_recency_rule"]["test"]
    assert chosen["roc_auc"] > baseline["roc_auc"]
    assert chosen["accuracy"] > baseline["accuracy"]
    assert trained["churn"]["features"] == F.FEATURES            # the API feeds the columns in this order


def test_risk_levels_mean_something(trained):
    rates = json.loads((MODELS / "metrics.json").read_text())["churn"]["risk_level_churn_rate"]
    assert rates["HIGH"] > rates["MEDIUM"] > rates["LOW"]


def test_batch_reasons_match_single_reasons(trained, real_data):
    table = F.training_table(real_data).head(5)
    pipe, typical = trained["churn"]["pipeline"], trained["churn"]["typical"]
    batch = T.reasons_many(pipe, table, typical)
    for i, user in enumerate(table.index):
        assert batch[i] == T.reasons(pipe, table.loc[[user]], typical)
