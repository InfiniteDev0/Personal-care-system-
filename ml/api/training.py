"""
Retraining while the shop stays open.

POST /train runs the same steps as `pnpm ml:train` (src/train.py: both models, metrics.json and a
history row per score in MySQL model_metrics) on a worker thread, then loads the new models.
GET /train/status reports  idle -> training -> ready | failed. One job at a time; until it
finishes, the models already in memory keep answering.
"""
import logging
import threading
import time
from datetime import datetime, timezone

from src import train

from .store import store

log = logging.getLogger("ml.training")


class TrainingJob:
    def __init__(self):
        self._lock = threading.Lock()
        self.state, self.started_at, self.seconds, self.error = "idle", None, None, None

    def snapshot(self) -> dict:
        with self._lock:
            return {"state": self.state, "started_at": self.started_at, "seconds": self.seconds, "error": self.error}

    def begin(self) -> bool:
        """Starts a run; False if one is already going."""
        with self._lock:
            if self.state == "training":
                return False
            self.state, self.seconds, self.error = "training", None, None
            self.started_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        threading.Thread(target=self._work, name="training", daemon=True).start()
        return True

    def _work(self) -> None:
        t0, error = time.time(), None
        try:
            train.main()
            store.load()
            if not store.ready:
                error = f"Trained, but the new models didn't load: {store.problem}"
        except Exception as e:  # noqa: BLE001  the admin page has to show what went wrong
            log.exception("Training failed")
            error = f"{type(e).__name__}: {e}"[:400]
        with self._lock:
            self.state = "failed" if error else "ready"
            self.seconds, self.error = round(time.time() - t0), error


job = TrainingJob()
