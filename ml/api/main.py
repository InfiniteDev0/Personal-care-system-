"""
The smart waiter's service hatch (FastAPI) -> http://127.0.0.1:8002   docs: /docs

    pnpm dev:ml      (or: cd ml; .venv\\Scripts\\python -m uvicorn api.main:app --port 8002)

  GET  /health                 is the server up, which models are loaded       (open)
  POST /predict-churn          churn probability + HIGH/MEDIUM/LOW + reasons   (X-API-Key)
  POST /get-recommendations    "Recommended For You" for one customer          (X-API-Key)
  GET  /similar-items          "You may also like" for one product             (X-API-Key)
  GET  /model-metrics          the scorecards from training                    (X-API-Key)
  POST /refresh                reload the models and rescore everyone          (X-API-Key)

Errors look like the Java API's: { "error", "message", "status" }.
"""
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from http import HTTPStatus

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .schemas import (ChurnRequest, ChurnResponse, Health, RecommendationRequest, RecommendationResponse,
                      SimilarResponse)
from .security import require_api_key
from .store import store

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    store.load()            # once, at startup
    yield


app = FastAPI(
    title="Dewlane ML Service",
    version="1.0.0",
    description="Churn prediction and product recommendations for the Dewlane personal care shop. "
                "Click **Authorize** and paste the `ML_API_KEY` from `.env` to try the endpoints.",
    lifespan=lifespan,
)


def require_models() -> None:
    if not store.ready:
        raise HTTPException(503, f"The AI models are not loaded: {store.problem}")


keyed = [Depends(require_api_key), Depends(require_models)]


# ---- errors in the same shape as the Java API ----------------------------------------------

def _error(status: int, message) -> JSONResponse:
    return JSONResponse(status_code=status,
                        content={"error": HTTPStatus(status).phrase, "message": message, "status": status})


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException):
    return _error(exc.status_code, exc.detail)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    problems = "; ".join(f"{'.'.join(str(p) for p in e['loc'][1:])}: {e['msg']}" for e in exc.errors())
    return _error(422, problems or "Invalid request")


# ---- endpoints --------------------------------------------------------------------------------

@app.get("/health", response_model=Health, tags=["status"])
def health():
    """The 'we're open' sign. Needs no API key."""
    out = {"status": "UP", "service": "dewlane-ml", "time": datetime.now(timezone.utc).isoformat(),
           "models_loaded": store.ready, "problem": store.problem}
    if store.ready:
        out |= {"churn_model": store.churn["version"], "recommender_model": store.rec_bundle["version"],
                "data_as_of": store.as_of.isoformat(timespec="seconds"), "customers_scored": len(store.scores)}
    return out


@app.post("/predict-churn", response_model=ChurnResponse, dependencies=keyed, tags=["churn"])
def predict_churn(req: ChurnRequest):
    """Churn risk for the given customers (or every customer with an order), highest risk first."""
    ids = req.user_ids if req.user_ids is not None else sorted(store.scores)
    found, not_found = [], []
    for u in dict.fromkeys(ids):                      # keep order, drop duplicates
        p = store.churn_prediction(u)
        (found if p else not_found).append(p or u)
    if req.risk_levels:
        found = [p for p in found if p.get("risk_level") in req.risk_levels]
    found.sort(key=lambda p: -(p.get("churn_probability") or -1))
    return {"model_version": store.churn["version"], "model": store.churn["model"],
            "scored_as_of": store.as_of.isoformat(timespec="seconds"), "thresholds": store.churn["thresholds"],
            "count": len(found), "predictions": found, "not_found": not_found}


@app.post("/get-recommendations", response_model=RecommendationResponse, dependencies=keyed,
          tags=["recommendations"])
def get_recommendations(req: RecommendationRequest):
    """'Recommended For You': never something they own, never hidden or sold out."""
    return store.recommend(req.user_id, req.k)


@app.get("/similar-items", response_model=SimilarResponse, dependencies=keyed, tags=["recommendations"])
def similar_items(product_id: str = Query(pattern=r"^[0-9a-f]{24}$", description="MongoDB product id"),
                  k: int = Query(8, ge=1, le=30)):
    """'You may also like' for a product page."""
    if product_id not in store.recommender.meta.index:
        raise HTTPException(404, f"Product {product_id} is not known to the model (retrain after adding products).")
    items = store.recommender.similar(product_id, k, exclude=store.unavailable())
    return {"product_id": product_id, "model_version": store.rec_bundle["version"], "items": items}


@app.get("/model-metrics", dependencies=keyed, tags=["status"])
def model_metrics():
    """The scorecards saved by `pnpm ml:train` (for the admin's Model Health page)."""
    m = store.metrics
    churn, rec = m.get("churn", {}), m.get("recommender", {})
    chosen = churn.get("results", {}).get(churn.get("model"), {})
    return {
        "churn": {
            "version": churn.get("version"), "trained_at": churn.get("trained_at"), "model": churn.get("model"),
            "cutoff": churn.get("cutoff"), "customers": churn.get("customers"),
            "test_customers": churn.get("test_customers"), "churn_rate": churn.get("churn_rate"),
            "risk_thresholds": churn.get("risk_thresholds"), "risk_level_churn_rate": churn.get("risk_level_churn_rate"),
            "test": chosen.get("test"), "cross_validation": chosen.get("cv_mean"),
            "confusion": chosen.get("confusion_test"), "importance": churn.get("importance"),
            "baseline": churn.get("results", {}).get("baseline_recency_rule"),
            "all_models": {k: v.get("test") for k, v in churn.get("results", {}).items()},
        },
        "recommender": {
            "version": rec.get("version"), "trained_at": rec.get("trained_at"), "model": rec.get("model"),
            "split": rec.get("split"), "test_customers": rec.get("test_customers"), "blend": rec.get("blend"),
            "test": rec.get("results", {}).get(rec.get("model")), "all_methods": rec.get("results"),
            "cold_start": rec.get("cold_start_results"),
        },
    }


@app.post("/refresh", response_model=Health, dependencies=[Depends(require_api_key)], tags=["status"])
def refresh():
    """Reload the .pkl files and rescore every customer (after `pnpm ml:train`, or new orders)."""
    store.load()
    return health()
