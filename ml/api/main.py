"""The smart waiter's front door (FastAPI).

Phase 1: only /health, so we can check the Python server starts.
Phase 6 adds /predict-churn, /get-recommendations, /similar-items and /model-metrics.
"""

from datetime import datetime, timezone

from fastapi import FastAPI

app = FastAPI(
    title="Dewlane ML Service",
    description="Churn prediction and product recommendations for the Dewlane personal care shop.",
    version="0.1.0",
)


@app.get("/health")
def health() -> dict:
    """The 'we're open' sign. Needs no API key."""
    return {
        "status": "UP",
        "service": "dewlane-ml",
        "time": datetime.now(timezone.utc).isoformat(),
    }
