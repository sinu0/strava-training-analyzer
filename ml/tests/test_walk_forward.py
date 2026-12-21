from datetime import date

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from app import walk_forward
from app.main import app
from app.models import BaselineModel, LightGbmModel, MlpModel
from tests.synthetic import generate


def fast_factories(include_mlp: bool = False):
    factories = {
        "baseline": BaselineModel,
        "lightgbm": lambda: LightGbmModel(walk_forward.FEATURES),
    }
    if include_mlp:
        factories["mlp"] = lambda: MlpModel(walk_forward.FEATURES, epochs=15)
    return factories


def test_folds_never_train_on_the_same_month_or_later():
    rows, _ = generate(days=200)
    frame = walk_forward.to_frame(rows)

    folds = list(walk_forward.month_folds(frame, min_train_rows=100))

    assert folds
    for month, train, test in folds:
        assert frame.loc[train, "date"].max() < month.to_timestamp()
        assert (frame.loc[test, "month"] == month).all()


def test_months_before_minimum_training_size_are_not_scored():
    rows, _ = generate(days=200)
    frame = walk_forward.to_frame(rows)
    first_month = frame["month"].min()

    result = walk_forward.run(rows, min_train_rows=300, factories=fast_factories())

    scored_ids = {p["id"] for p in result["predictions"]}
    first_month_ids = set(frame.loc[frame["month"] == first_month, "id"])
    assert scored_ids.isdisjoint(first_month_ids)


def test_model_beats_baseline_and_recovers_hidden_daily_form():
    rows, form = generate()

    result = walk_forward.run(rows, min_train_rows=400, factories=fast_factories())

    speed = result["metrics"]["targets"]["speed"]
    assert speed["champion"] == "lightgbm"
    assert speed["trusted"] is True
    assert speed["algorithms"]["lightgbm"]["mae"] < speed["algorithms"]["baseline"]["mae"]
    predicted = {p["id"]: p["logSpeed"] for p in result["predictions"]}
    frame = walk_forward.to_frame(rows)
    frame = frame[frame["id"].isin(predicted)]
    frame["residual"] = frame["logSpeed"] - frame["id"].map(predicted)
    daily = frame.groupby(frame["date"].dt.date)["residual"].mean()
    truth = pd.Series({day: value for day, value in form.items() if day in daily.index})
    assert np.corrcoef(daily.loc[truth.index], truth)[0, 1] > 0.6


def test_each_month_is_scored_by_the_model_chosen_on_earlier_months_only():
    rows, _ = generate()
    frame = walk_forward.to_frame(rows)

    result = walk_forward.run(rows, min_train_rows=400, factories=fast_factories())

    first_scored = next(walk_forward.month_folds(frame, 400))[0]
    predicted = {p["id"] for p in result["predictions"] if p["logSpeed"] is not None}
    # the first scored month has no earlier months to choose a model on
    assert predicted.isdisjoint(set(frame.loc[frame["month"] == first_scored, "id"]))
    later = set(frame.loc[frame["month"] > first_scored, "id"])
    assert len(predicted & later) > 0.5 * len(later)


def test_no_signal_means_not_trusted_and_no_predictions():
    rng = np.random.default_rng(3)
    rows, _ = generate(wind_effect=0.0, hr_effect=0.0, form_sd=0.0)
    for row in rows:
        row["features"] = {"priorLogSpeed": row["features"]["priorLogSpeed"], "distanceM": float(rng.normal(1500, 300))}

    result = walk_forward.run(rows, min_train_rows=400, factories=fast_factories())

    assert result["metrics"]["targets"]["speed"]["trusted"] is False
    assert result["predictions"] == []


def test_power_target_without_measured_power_is_empty():
    rows, _ = generate(days=200)

    result = walk_forward.run(rows, min_train_rows=100, factories=fast_factories())

    power = result["metrics"]["targets"]["power"]
    assert power["scoredRows"] == 0
    assert power["trusted"] is False
    assert all(p["logPower"] is None for p in result["predictions"])


def test_neural_network_learns_conditions():
    rows, _ = generate(days=400)

    result = walk_forward.run(rows, min_train_rows=400, factories=fast_factories(include_mlp=True))

    algorithms = result["metrics"]["targets"]["speed"]["algorithms"]
    assert algorithms["mlp"]["mae"] < algorithms["baseline"]["mae"]


def test_api_contract():
    client = TestClient(app)
    rows, _ = generate(days=60)
    payload = {"rows": rows, "config": {"minTrainRows": 10_000}}

    response = client.post("/v1/form/walk-forward", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["modelVersion"] == walk_forward.MODEL_VERSION
    assert set(body["metrics"]["targets"]) == {"speed", "power"}
    assert body["predictions"] == []
    assert client.get("/health").json()["status"] == "ok"
