"""
Trains both models in one go (pnpm ml:train):

    1. the churn detector   -> models/churn_model.pkl
    2. the recommender      -> models/recommender.pkl
    3. both scorecards      -> models/metrics.json (committed) + MySQL model_metrics (a history of every run)

After retraining, restart the ML server or call POST /refresh.
"""
import time

from . import data_loader as dl
from . import train_churn, train_recommender

# Which scores go into the MySQL model_metrics table (the admin's Model Health history)
CHURN_KEYS = ["accuracy", "precision", "recall", "f1", "roc_auc"]
REC_KEYS = ["precision_at_5", "precision_at_10", "recall_at_10", "hit_rate_at_10"]


def record(churn: dict, rec: dict) -> int:
    """Append this run's test scores to MySQL model_metrics. Returns the number of rows written."""
    chosen = churn["results"][churn["model"]]["test"]
    hybrid = rec["results"]["hybrid"]
    rows = [("churn", churn["version"], k, chosen[k]) for k in CHURN_KEYS]
    rows += [("recommender", rec["version"], k, hybrid[k]) for k in REC_KEYS]
    with dl._mysql() as conn, conn.cursor() as cur:
        cur.executemany("INSERT INTO model_metrics (model_name, model_version, metric, value) VALUES (%s,%s,%s,%s)",
                        rows)
        conn.commit()
    return len(rows)


def main():
    t0 = time.time()
    data = dl.load_all()
    print(f"Loaded the shop's data in {time.time() - t0:.1f}s\n")
    print("1. Churn")
    churn = train_churn.main(data)
    print("\n2. Recommendations")
    rec = train_recommender.main(data)
    n = record(churn, rec)
    print(f"\nRecorded {n} scores in MySQL model_metrics. Done in {time.time() - t0:.0f}s.")
    print("Restart the ML server (or POST /refresh) to use the new models.")


if __name__ == "__main__":
    main()
