from fastapi.testclient import TestClient

from api.main import app

client = TestClient(app)


def test_health_says_up():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "UP"
    assert res.json()["service"] == "dewlane-ml"
