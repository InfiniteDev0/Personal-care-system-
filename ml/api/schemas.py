"""
The order slips: Pydantic models describe exactly what goes in and comes out of each endpoint.
FastAPI checks every request against them (wrong type, k too big... = a clear 422 error) and
draws the /docs page from them.
"""
from typing import Literal

from pydantic import BaseModel, Field

RiskLevel = Literal["HIGH", "MEDIUM", "LOW"]


# ---- churn ---------------------------------------------------------------------------------

class ChurnRequest(BaseModel):
    user_ids: list[int] | None = Field(None, max_length=5000,
                                       description="Customers to score. Leave out to score every customer with an order.")
    risk_levels: list[RiskLevel] | None = Field(None, description="Only return these levels, e.g. [\"HIGH\"].")

    model_config = {"json_schema_extra": {"examples": [{"user_ids": [1003, 1237]}, {"risk_levels": ["HIGH"]}]}}


class Reason(BaseModel):
    feature: str
    label: str = Field(description="How it reads on the admin page")
    value: float = Field(description="This customer's value")
    typical: float = Field(description="A typical customer's value (the median)")
    risk_drop: float = Field(description="How much the risk would fall if this were typical")


class ChurnPrediction(BaseModel):
    user_id: int
    churn_probability: float | None = Field(None, description="0-1, the chance of no paid order in the next 60 days")
    risk_level: RiskLevel | None = None
    reasons: list[Reason] = []
    note: str | None = None


class ChurnResponse(BaseModel):
    model_version: str
    model: str
    scored_as_of: str
    thresholds: dict[str, float]
    count: int
    predictions: list[ChurnPrediction]
    not_found: list[int] = []


# ---- recommendations ---------------------------------------------------------------------

class RecommendationRequest(BaseModel):
    user_id: int = Field(gt=0)
    k: int = Field(10, ge=1, le=30, description="How many suggestions")

    model_config = {"json_schema_extra": {"examples": [{"user_id": 1003, "k": 10}]}}


class RecommendedItem(BaseModel):
    product_id: str
    score: float
    because_product_id: str | None = Field(None, description="The past product that pulled this one up the most")


class RecommendationResponse(BaseModel):
    user_id: int
    model_version: str
    source: Literal["live", "snapshot"] = Field(description="live = read the customer's latest clicks just now")
    cold_start: bool = Field(description="True when we know too little about the customer and lean on their profile")
    items: list[RecommendedItem]


class SimilarItem(BaseModel):
    product_id: str
    score: float


class SimilarResponse(BaseModel):
    product_id: str
    model_version: str
    items: list[SimilarItem]


# ---- health ------------------------------------------------------------------------------

class Health(BaseModel):
    status: Literal["UP"]
    service: str
    time: str
    models_loaded: bool
    churn_model: str | None = None
    recommender_model: str | None = None
    data_as_of: str | None = None
    customers_scored: int = 0
    problem: str | None = Field(None, description="Why the models are not loaded, if they aren't")


# ---- retraining --------------------------------------------------------------------------

class TrainingStatus(BaseModel):
    state: Literal["idle", "training", "ready", "failed"]
    started_at: str | None = None
    seconds: int | None = Field(None, description="How long the last run took")
    error: str | None = None
