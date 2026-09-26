"""ML sidecar for the Strava Training Analyzer: stateless training + scoring of the day-form model."""
from __future__ import annotations

from datetime import date

from fastapi import FastAPI
from pydantic import BaseModel, Field

from . import walk_forward

app = FastAPI(title="strava-analizator-ml", version=walk_forward.MODEL_VERSION)


class Row(BaseModel):
    id: str
    date: date
    segmentId: int
    logSpeed: float
    logPower: float | None = None
    gear: str | None = None
    features: dict[str, float | None] = Field(default_factory=dict)


class Config(BaseModel):
    minTrainRows: int = Field(default=1500, ge=10)


class WalkForwardRequest(BaseModel):
    rows: list[Row]
    config: Config = Field(default_factory=Config)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "modelVersion": walk_forward.MODEL_VERSION}


@app.post("/v1/form/walk-forward")
def form_walk_forward(request: WalkForwardRequest) -> dict:
    # sync handler: FastAPI runs it in a worker thread, so a long training does not block /health
    rows = [row.model_dump(mode="json") for row in request.rows]
    return walk_forward.run(rows, request.config.minTrainRows)
