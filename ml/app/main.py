"""ML sidecar for the Strava Training Analyzer: stateless training + scoring of the day-form model."""
from __future__ import annotations

from datetime import date

from fastapi import FastAPI
from pydantic import BaseModel, Field

import numpy as np

import pandas as pd

from . import forecast, hr_model, walk_forward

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


class HrRide(BaseModel):
    id: str
    date: date
    stepSec: float = Field(gt=0)
    power: list[float]
    hr: list[float]
    usable: list[bool]
    kj: list[float]
    tempC: float | None = None
    weight: float = Field(default=1.0, ge=0, le=1)
    breaks: list[bool] | None = None
    indoor: bool = False


class HrConfig(BaseModel):
    windowDays: int = Field(default=21, ge=3)
    minRides: int = Field(default=3, ge=1)
    minMinutes: float = Field(default=90, ge=10)
    hrMax: float | None = None


class HrModelRequest(BaseModel):
    rides: list[HrRide]
    config: HrConfig = Field(default_factory=HrConfig)


@app.post("/v1/hr-model/rolling")
def hr_model_rolling(request: HrModelRequest) -> dict:
    rides = [
        hr_model.Ride(ride.id, ride.date, ride.stepSec, np.asarray(ride.power, dtype=float),
                      np.asarray(ride.hr, dtype=float), np.asarray(ride.usable, dtype=bool),
                      np.asarray(ride.kj, dtype=float), ride.tempC, ride.weight,
                      np.asarray(ride.breaks, dtype=bool) if ride.breaks is not None else None, ride.indoor)
        for ride in request.rides
        if len(ride.power) == len(ride.hr) == len(ride.usable) == len(ride.kj)
        and (ride.breaks is None or len(ride.breaks) == len(ride.power))
    ]
    config = request.config
    return hr_model.run(rides, config.windowDays, config.minRides, config.minMinutes, config.hrMax)


class DailyLoad(BaseModel):
    date: date
    tss: float | None = None  # null = a ride with unknown TSS (never a rest day)
    srpe: float = 0.0


class SessionTarget(BaseModel):
    date: date
    value: float


class ForecastRequest(BaseModel):
    loads: list[DailyLoad]
    targets: list[SessionTarget]
    minTrain: int = Field(default=40, ge=10)


@app.post("/v1/forecast/walk-forward")
def forecast_walk_forward(request: ForecastRequest) -> dict:
    if not request.loads or len(request.targets) <= request.minTrain:
        return {"modelVersion": forecast.MODEL_VERSION, "target": "cardiacCostBpm", "sessions": len(request.targets),
                "algorithms": {}, "champion": None, "trusted": False, "next": None}
    loads = pd.DataFrame([{"date": pd.Timestamp(item.date), "tss": item.tss, "srpe": item.srpe} for item in request.loads])
    loads = loads.groupby("date").sum(min_count=1)
    loads["srpe"] = loads["srpe"].fillna(0.0)
    days = pd.date_range(loads.index.min(), loads.index.max())
    rest = days.difference(loads.index)  # days absent from the request are rest days; a null TSS stays unknown
    loads = loads.reindex(days)
    loads.loc[rest] = 0.0
    targets = pd.Series([item.value for item in request.targets], index=pd.DatetimeIndex([pd.Timestamp(item.date) for item in request.targets]))
    return forecast.run(forecast.ForecastInput(loads, targets), request.minTrain)
