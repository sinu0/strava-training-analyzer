from datetime import date, timedelta

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from app import forecast
from app.main import app


def synthetic(days=420, effect=True, seed=3):
    rng = np.random.default_rng(seed)
    index = pd.date_range(date(2025, 1, 1), periods=days)
    tss = pd.Series(np.where(rng.random(days) < 0.6, rng.gamma(4, 20, days), 0.0), index=index)
    loads = pd.DataFrame({"tss": tss, "srpe": tss * 3})
    fitness = tss.ewm(alpha=1 / 42, adjust=False).mean().shift(1).fillna(0)
    fatigue = tss.ewm(alpha=1 / 7, adjust=False).mean().shift(1).fillna(0)
    ride_days = index[tss > 0]
    value = (0.05 * fitness - 0.12 * fatigue) if effect else pd.Series(0.0, index=index)
    targets = pd.Series(value.reindex(ride_days).to_numpy() + rng.normal(0, 1.0, len(ride_days)), index=ride_days)
    return forecast.ForecastInput(loads, targets)


def fast(inputs):
    features = forecast.load_features(inputs.loads.reindex(pd.date_range(inputs.loads.index.min(),
                                                                          inputs.loads.index.max() + timedelta(days=1))).fillna(0))
    return {"banister": lambda: forecast.Banister(inputs.loads), "lightgbm": lambda: forecast.LightGbm(features)}


def test_features_use_only_earlier_days():
    inputs = synthetic(60)
    features = forecast.load_features(inputs.loads)
    day = inputs.loads.index[30]
    assert features.loc[day, "tss1"] == inputs.loads["tss"].iloc[29]


def test_fitness_fatigue_response_beats_persistence_and_is_published():
    inputs = synthetic()
    result = forecast.run(inputs, min_train=60, factories=fast(inputs))
    assert result["champion"] in ("banister", "lightgbm")
    assert result["algorithms"][result["champion"]]["mae"] < result["algorithms"]["persistence"]["mae"]
    assert result["trusted"] is True
    assert result["next"]["date"] == (inputs.loads.index.max() + timedelta(days=1)).date().isoformat()


def test_no_load_effect_is_not_published():
    inputs = synthetic(effect=False)
    result = forecast.run(inputs, min_train=60, factories=fast(inputs))
    assert result["trusted"] is False
    assert result["next"] is None


def test_full_model_set_runs_including_gru():
    inputs = synthetic(200)
    result = forecast.run(inputs, min_train=60)
    assert set(result["algorithms"]) == {"persistence", "mean", "banister", "busso", "lightgbm", "gru"}


def test_api_contract():
    client = TestClient(app)
    payload = {"loads": [{"date": "2025-01-01", "tss": 50, "srpe": 200}], "targets": [{"date": "2025-01-01", "value": 1.0}],
               "minTrain": 40}
    body = client.post("/v1/forecast/walk-forward", json=payload).json()
    assert body["trusted"] is False and body["algorithms"] == {}


def test_unknown_tss_is_not_a_rest_day():
    inputs = synthetic()
    day = inputs.loads.index[200]
    loads = inputs.loads.copy()
    loads.loc[day, "tss"] = float("nan")
    features = forecast.load_features(loads)
    assert np.isnan(features.loc[day + timedelta(days=1), "tss1"])
    assert features.loc[day + timedelta(days=1), "restDays"] == 0
    assert not features["ctl"].loc[day:].isna().any()  # the EWMA skips the day instead of zeroing it
    result = forecast.run(forecast.ForecastInput(loads, inputs.targets), min_train=60)
    blocked = {d for d in inputs.targets.index if 0 < (d - day).days <= forecast.SEQUENCE_DAYS}
    assert result["sessions"] == len(inputs.targets) - len(blocked)


def test_api_accepts_null_tss():
    client = TestClient(app)
    payload = {"loads": [{"date": "2025-01-01", "tss": None, "srpe": 0}, {"date": "2025-01-03", "tss": 40, "srpe": 0}],
               "targets": [{"date": "2025-01-01", "value": 1.0}], "minTrain": 40}
    assert client.post("/v1/forecast/walk-forward", json=payload).status_code == 200
