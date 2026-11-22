"""
The pantry: the trained models and today's customer cards, loaded ONCE when the server starts.
(Loading a model on every request would be like baking fresh bread for every single order.)

  churn            every customer is scored at startup, "as of" the latest moment anything happened
                   in the shop, so the admin's customer list is instant. POST /refresh rescores.
  recommendations  read the customer's clicks, orders and profile LIVE on each request, so a click
                   in the shop changes the suggestions straight away. If a database is down, we
                   fall back to the history saved with the model.

If the models have not been trained yet, the server still starts: /health says why, and the AI
endpoints answer 503 "run pnpm ml:train" instead of crashing.
"""
import json
import logging
import threading
from pathlib import Path

import joblib
import pandas as pd

from src import data_loader as dl
from src import features as F
from src import train_churn as T
from src.recommender import MIN_HISTORY, bought, interactions

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"
FILES = ("churn_model.pkl", "recommender.pkl", "metrics.json")
log = logging.getLogger("ml.store")


class ModelStore:
    def __init__(self):
        self._lock = threading.Lock()
        self.ready, self.problem = False, "not loaded yet"
        self.churn = self.rec_bundle = self.recommender = None
        self.metrics, self.scores, self.customers, self.as_of = {}, {}, set(), None

    # ---- loading -------------------------------------------------------------------------
    def load(self) -> None:
        """Load (or reload) the models and rescore everyone. Never raises: problems go to /health."""
        try:
            missing = [name for name in FILES if not (MODELS_DIR / name).exists()]
            if missing:
                raise RuntimeError(f"Missing {', '.join(missing)} in ml/models. Run `pnpm ml:train` first.")
            churn = joblib.load(MODELS_DIR / "churn_model.pkl")
            rec = joblib.load(MODELS_DIR / "recommender.pkl")
            metrics = json.loads((MODELS_DIR / "metrics.json").read_text())
            if churn["features"] != F.FEATURES:
                raise RuntimeError("churn_model.pkl was trained on different features. Run `pnpm ml:train` again.")

            # today's cards for every customer, scored in one go
            data = dl.load_all()
            as_of = F.data_end(data) + pd.Timedelta(seconds=1)
            cards = F.build_features(data, as_of)
            paid = data["orders"][data["orders"]["status"].isin(dl.PAID_STATUSES)]
            buyers = cards[cards.index.isin(set(paid["user_id"]))]
            proba = churn["pipeline"].predict_proba(buyers[F.FEATURES])[:, 1] if len(buyers) else []
            why = T.reasons_many(churn["pipeline"], buyers, churn["typical"])
            scores = {int(u): {"p": float(p), "reasons": r} for u, p, r in zip(buyers.index, proba, why)}
        except Exception as e:                                        # keep the server up, say what's wrong
            log.error("Models not loaded: %s", e)
            with self._lock:
                self.ready, self.problem = False, str(e)
            return

        with self._lock:          # swap everything at once, so a request never sees half old, half new
            self.churn, self.rec_bundle, self.recommender = churn, rec, rec["recommender"]
            self.metrics, self.scores, self.as_of = metrics, scores, as_of
            self.customers = {int(u) for u in cards.index}
            self.ready, self.problem = True, None
        log.info("Loaded %s + %s, scored %d customers as of %s", churn["version"], rec["version"], len(scores), as_of)

    # ---- churn -----------------------------------------------------------------------------
    def churn_prediction(self, user_id: int) -> dict | None:
        if user_id in self.scores:
            s = self.scores[user_id]
            return {"user_id": user_id, "churn_probability": round(s["p"], 4),
                    "risk_level": T.risk_level(s["p"], self.churn["thresholds"]), "reasons": s["reasons"]}
        if user_id in self.customers:
            return {"user_id": user_id, "note": "No paid orders yet, so there is nothing to predict from."}
        return None

    # ---- recommendations -------------------------------------------------------------------
    def history(self, user_id: int) -> tuple[dict, set, dict, str]:
        """(signals, owned products, profile, 'live' | 'snapshot') for one customer."""
        try:
            mini = dl.user_signals(user_id)
            inter = interactions(mini)
            return (dict(zip(inter["product_id"], inter["strength"])), bought(mini).get(user_id, set()),
                    mini["profile"], "live")
        except Exception as e:                                      # a database is down: use the saved copy
            log.warning("Live history failed for %s (%s); using the snapshot", user_id, e)
            r = self.recommender
            return r.histories.get(user_id, {}), r.owned.get(user_id, set()), r.profiles.get(user_id, {}), "snapshot"

    @staticmethod
    def unavailable() -> set:
        try:
            return dl.unavailable_products()
        except Exception as e:
            log.warning("Could not check live stock (%s); using the stock saved with the model", e)
            return set()

    def recommend(self, user_id: int, k: int) -> dict:
        history, owned, profile, source = self.history(user_id)
        items = self.recommender.recommend(history, owned | self.unavailable(), k, profile=profile, explain=True)
        return {"user_id": user_id, "model_version": self.rec_bundle["version"], "source": source,
                "cold_start": sum(1 for v in history.values() if v > 0) < MIN_HISTORY,
                "items": [{"product_id": i["product_id"], "score": i["score"], "because_product_id": i["because"]}
                          for i in items]}


store = ModelStore()
