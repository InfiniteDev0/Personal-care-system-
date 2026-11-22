"""
Shared test helpers.

Some tests need the real databases (MySQL + MongoDB running, practice data generated) and the
trained models (pnpm ml:train). When those are missing, the tests SKIP with a clear reason
instead of failing, so `pnpm ml:test` still works on a fresh machine.
"""
from pathlib import Path

import pytest

ML = Path(__file__).resolve().parents[1]
MODELS = ML / "models"


@pytest.fixture(scope="session")
def real_data():
    """Every table from the real databases, loaded once for the whole test run."""
    from src import data_loader as dl
    try:
        data = dl.load_all()
    except Exception as e:                       # databases not running
        pytest.skip(f"databases not reachable: {e}")
    if data["orders"].empty:
        pytest.skip("no orders yet: run `pnpm data:generate`")
    return data


@pytest.fixture(scope="session")
def trained():
    """The saved models (skips if `pnpm ml:train` hasn't been run)."""
    import joblib
    paths = [MODELS / "churn_model.pkl", MODELS / "recommender.pkl", MODELS / "metrics.json"]
    if not all(p.exists() for p in paths):
        pytest.skip("models not trained yet: run `pnpm ml:train`")
    return {"churn": joblib.load(paths[0]), "rec": joblib.load(paths[1])["recommender"]}
