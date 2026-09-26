"""Walk-forward training and scoring of the day-form model.

For every calendar month M, each model is fit only on rows dated before the first day of M and then
predicts the rows of M. Every prediction is therefore out-of-sample and never uses the future. The
algorithm with the lowest out-of-sample error wins per target; it is "trusted" (its predictions are
returned) only when it beats the naive baseline by a clear margin.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Callable, Iterable

import numpy as np
import pandas as pd

from .models import BaselineModel, LightGbmModel, MlpModel

MODEL_VERSION = "day-form-1"
FEATURES = [
    "priorLogSpeed",
    "priorLogPower",
    "priorCount",
    "priorPowerCount",
    "distanceM",
    "averageGrade",
    "elevationGainM",
    "averageHeartrate",
    "averageCadence",
    "secondsIntoRide",
    "kilojoulesBefore",
    "headwindMs",
    "crosswindMs",
    "temperatureC",
    "hourOfDay",
]
# a model must cut the baseline's error by at least this share to be trusted
MIN_RELATIVE_IMPROVEMENT = 0.02


@dataclass(frozen=True)
class Target:
    name: str
    column: str
    prior: str


TARGETS = [
    Target("speed", "logSpeed", "priorLogSpeed"),
    Target("power", "logPower", "priorLogPower"),
]

ModelFactory = Callable[[], object]


def default_factories() -> dict[str, ModelFactory]:
    return {
        "baseline": BaselineModel,
        "lightgbm": lambda: LightGbmModel(FEATURES),
        "mlp": lambda: MlpModel(FEATURES),
    }


def to_frame(rows: Iterable[dict]) -> pd.DataFrame:
    records = []
    for row in rows:
        record = {
            "id": row["id"],
            "date": row["date"],
            "segmentId": int(row["segmentId"]),
            "logSpeed": row["logSpeed"],
            "logPower": row.get("logPower"),
            "gear": row.get("gear"),
        }
        features = row.get("features") or {}
        for name in FEATURES:
            record[name] = features.get(name)
        records.append(record)
    frame = pd.DataFrame.from_records(records, columns=["id", "date", "segmentId", "logSpeed", "logPower", "gear", *FEATURES])
    frame["date"] = pd.to_datetime(frame["date"])
    frame["month"] = frame["date"].dt.to_period("M")
    for column in ["logSpeed", "logPower", *FEATURES]:
        frame[column] = pd.to_numeric(frame[column], errors="coerce")
    return frame.sort_values("date", kind="stable").reset_index(drop=True)


def month_folds(frame: pd.DataFrame, min_train_rows: int):
    """Yield (month, train_index, test_index); training rows are strictly before the month."""
    for month in sorted(frame["month"].unique()):
        month_start = month.to_timestamp()
        train = frame.index[frame["date"] < month_start]
        if len(train) < min_train_rows:
            continue
        test = frame.index[frame["month"] == month]
        yield month, train, test


def evaluate_target(frame: pd.DataFrame, target: Target, min_train_rows: int,
                    factories: dict[str, ModelFactory]) -> tuple[dict, pd.Series | None]:
    data = frame[frame[target.column].notna()].reset_index(drop=True)
    oof = {name: pd.Series(np.nan, index=data.index) for name in factories}
    folds = 0
    for _, train, test in month_folds(data, min_train_rows):
        folds += 1
        train_frame, test_frame = data.loc[train], data.loc[test]
        fallback = float(train_frame[target.column].mean())
        train_offset = train_frame[target.prior].fillna(fallback).to_numpy()
        test_offset = test_frame[target.prior].fillna(fallback).to_numpy()
        delta = train_frame[target.column].to_numpy() - train_offset
        for name, factory in factories.items():
            model = factory().fit(train_frame, delta)
            oof[name].loc[test] = test_offset + model.predict(test_frame)

    scored = oof["baseline"].notna()
    algorithms = {}
    for name, predictions in oof.items():
        mask = predictions.notna()
        if mask.any():
            error = np.abs(data.loc[mask, target.column] - predictions[mask])
            algorithms[name] = {"mae": round(float(error.mean()), 6), "rows": int(mask.sum())}

    metrics = {"folds": folds, "scoredRows": int(scored.sum()), "algorithms": algorithms,
               "champion": None, "trusted": False}
    if not algorithms:
        return metrics, None
    champion = min(algorithms, key=lambda name: algorithms[name]["mae"])
    baseline_mae = algorithms["baseline"]["mae"]
    trusted = champion != "baseline" and algorithms[champion]["mae"] < baseline_mae * (1 - MIN_RELATIVE_IMPROVEMENT)
    metrics.update(champion=champion, trusted=trusted)
    if not trusted:
        return metrics, None
    return metrics, pd.Series(oof[champion].to_numpy(), index=data["id"]).dropna()


def run(rows: list[dict], min_train_rows: int, factories: dict[str, ModelFactory] | None = None) -> dict:
    factories = factories or default_factories()
    frame = to_frame(rows)
    predictions = {row_id: {"id": row_id, "logSpeed": None, "logPower": None} for row_id in frame["id"]}
    targets = {}
    for target in TARGETS:
        metrics, expected = evaluate_target(frame, target, min_train_rows, factories)
        targets[target.name] = metrics
        if expected is not None:
            key = target.column
            for row_id, value in expected.items():
                predictions[row_id][key] = float(value)
    return {
        "modelVersion": MODEL_VERSION,
        "metrics": {
            "trainedAt": datetime.now(timezone.utc).isoformat(),
            "rows": int(len(frame)),
            "minTrainRows": min_train_rows,
            "features": FEATURES,
            "targets": targets,
        },
        "predictions": [value for value in predictions.values() if value["logSpeed"] is not None or value["logPower"] is not None],
    }
