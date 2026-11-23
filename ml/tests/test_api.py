"""
The FastAPI server, tested in-process (TestClient: no port, no running server needed).

  * /health is open, and works even before the models are loaded
  * every AI endpoint needs the right X-API-Key (401 otherwise)
  * every churn answer has a valid risk level that matches its probability
  * recommendations never include something the customer already bought, or a sold-out product
  * bad input gets a clear 422 / 404 in the same { error, message, status } shape as the Java API

The tests after the first use the real databases and trained models, and skip if they aren't there.
"""
import pytest
from fastapi.testclient import TestClient

from src import data_loader as dl
from src.recommender import bought
from src.train_churn import risk_level

KEY = "test-key-123"
PROTECTED = [("post", "/predict-churn", {}), ("post", "/get-recommendations", {"user_id": 1005}),
             ("get", "/similar-items?product_id=6760d1000000000000000104", None), ("get", "/model-metrics", None),
             ("post", "/refresh", None)]


def test_health_is_open_without_models():
    from api.main import app
    r = TestClient(app).get("/health")                # no "with": the models are not loaded
    assert r.status_code == 200
    assert r.json()["status"] == "UP" and r.json()["service"] == "dewlane-ml"


@pytest.fixture(scope="module")
def client(trained, real_data):
    mp = pytest.MonkeyPatch()
    mp.setenv("ML_API_KEY", KEY)                                  # a test key, not the real one
    from api.main import app
    with TestClient(app) as c:                                     # runs the startup (loads models once)
        yield c
    mp.undo()


def call(client, method, url, body=None, key=KEY):
    headers = {"X-API-Key": key} if key else {}
    return client.post(url, json=body, headers=headers) if method == "post" else client.get(url, headers=headers)


def test_health_reports_loaded_models(client):
    body = client.get("/health").json()
    assert body["models_loaded"] is True and body["customers_scored"] > 0


@pytest.mark.parametrize("method, url, body", PROTECTED)
@pytest.mark.parametrize("key", [None, "wrong-key"])
def test_ai_endpoints_need_the_key(client, method, url, body, key):
    r = call(client, method, url, body, key=key)
    assert r.status_code == 401
    assert r.json() == {"error": "Unauthorized", "message": "Missing or wrong X-API-Key header.", "status": 401}


def test_churn_levels_are_valid_and_match_the_probability(client):
    r = call(client, "post", "/predict-churn", {})
    assert r.status_code == 200
    preds = r.json()["predictions"]
    assert preds and all(p["risk_level"] == risk_level(p["churn_probability"]) for p in preds)
    probs = [p["churn_probability"] for p in preds]
    assert probs == sorted(probs, reverse=True)                    # highest risk first


def test_churn_filters_and_unknown_customers(client):
    high = call(client, "post", "/predict-churn", {"risk_levels": ["HIGH"]}).json()["predictions"]
    assert all(p["risk_level"] == "HIGH" for p in high)
    body = call(client, "post", "/predict-churn", {"user_ids": [2, 99999999]}).json()
    assert body["not_found"] == [99999999]
    assert body["predictions"][0]["note"]                          # Wanjiru has no paid orders yet


def test_recommendations_follow_the_shop_rules(client, real_data):
    owned = bought(real_data)
    gone = dl.unavailable_products()
    for user in list(owned)[:15]:
        r = call(client, "post", "/get-recommendations", {"user_id": user, "k": 10})
        assert r.status_code == 200
        ids = {i["product_id"] for i in r.json()["items"]}
        assert ids and not ids & owned[user] and not ids & gone


def test_bad_input_gets_clear_errors(client):
    r = call(client, "post", "/get-recommendations", {"user_id": 1005, "k": 500})
    assert r.status_code == 422 and r.json()["status"] == 422 and "k" in r.json()["message"]
    r = call(client, "get", "/similar-items?product_id=ffffffffffffffffffffffff")
    assert r.status_code == 404 and r.json()["error"] == "Not Found"


def test_model_metrics_has_the_spec_numbers(client):
    m = call(client, "get", "/model-metrics").json()
    assert set(m["churn"]["test"]) >= {"accuracy", "precision", "recall", "roc_auc"}
    assert "precision_at_5" in m["recommender"]["test"]
    # the full scorecards too (the admin Model Health page draws the contest and the cold-start table)
    assert "logistic_regression" in m["churn"]["results"] and "cv_std" in m["churn"]["results"]["logistic_regression"]
    assert "hybrid" in m["recommender"]["results"] and "cold_start_results" in m["recommender"]
