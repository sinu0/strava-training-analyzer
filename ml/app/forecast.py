"""Walk-forward forecast of the next session's cardiac cost from the training-load history.

Compared models (each fitted only on sessions before the one it predicts):
  * persistence  - EWMA (lambda 0.3) of earlier targets: "like recently" baseline
  * mean         - mean of earlier targets: the null model "load has no effect"
  * banister     - fitness-fatigue impulse-response (Banister 1975): a + k1*g(42 d) - k2*h(7 d), time
                   constants chosen from a small grid by least squares
  * busso        - variable dose-response (Busso 2003): fatigue gain grows with recent load
                   (fatigue x recent-load interaction)
  * lightgbm     - gradient boosting on load features (ATL, CTL, TSB, sRPE, last 1/3/7 days, rest days)
  * gru          - small recurrent network over the last 28 days of daily load
A forecast is only published when the best model beats both baselines by at least 5% of their error:
fitness-fatigue parameters are individual and unstable (Imbach et al. 2022; Scarf et al. 2019).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd

MODEL_VERSION = "forecast-1"
MIN_IMPROVEMENT = 0.05
SEQUENCE_DAYS = 28
REFIT_EVERY = 10
SEED = 7


@dataclass
class ForecastInput:
    loads: pd.DataFrame      # index: date (daily, continuous), columns: tss, srpe
    targets: pd.Series       # index: date, value: session cardiac cost (bpm)


def _ewma(series: pd.Series, days: float) -> pd.Series:
    return series.ewm(alpha=1.0 / days, adjust=False).mean()


def load_features(loads: pd.DataFrame) -> pd.DataFrame:
    """Features known on the morning of each day (only earlier days' load)."""
    tss = loads["tss"].fillna(0.0)
    srpe = loads["srpe"].fillna(0.0)
    features = pd.DataFrame(index=loads.index)
    features["ctl"] = _ewma(tss, 42)
    features["atl"] = _ewma(tss, 7)
    features["tsb"] = features["ctl"] - features["atl"]
    features["srpe7"] = _ewma(srpe, 7)
    features["tss1"] = tss
    features["tss3"] = tss.rolling(3, min_periods=1).sum()
    features["tss7"] = tss.rolling(7, min_periods=1).sum()
    active = (tss + srpe) > 0
    rest = []
    count = 0
    for value in active:
        count = 0 if value else count + 1
        rest.append(count)
    features["restDays"] = rest
    return features.shift(1)


def _impulse(tss: pd.Series, tau: float) -> pd.Series:
    return _ewma(tss.fillna(0.0), tau).shift(1)


class Persistence:
    name = "persistence"

    def predict(self, history: pd.Series, when: date) -> float:
        return float(history.ewm(alpha=0.3, adjust=False).mean().iloc[-1])


class Mean:
    name = "mean"

    def predict(self, history: pd.Series, when: date) -> float:
        return float(history.mean())


class Banister:
    name = "banister"
    GRID = [(fit, fat) for fit in (28, 42, 60) for fat in (5, 7, 10)]

    def __init__(self, loads: pd.DataFrame, variable: bool = False):
        self.loads = loads
        self.variable = variable
        self.name = "busso" if variable else "banister"
        self.components = {
            (fit, fat): (_impulse(loads["tss"], fit), _impulse(loads["tss"], fat), _impulse(loads["tss"], 4))
            for fit, fat in self.GRID
        }
        self.best = None

    def _design(self, dates, key):
        fitness, fatigue, recent = self.components[key]
        g = fitness.reindex(dates).fillna(0).to_numpy()
        h = fatigue.reindex(dates).fillna(0).to_numpy()
        columns = [np.ones_like(g), g, -h]
        if self.variable:
            columns.append(-h * recent.reindex(dates).fillna(0).to_numpy() / 100.0)
        return np.column_stack(columns)

    def fit(self, history: pd.Series):
        best = None
        for key in self.GRID:
            x = self._design(history.index, key)
            coef, *_ = np.linalg.lstsq(x, history.to_numpy(), rcond=None)
            error = float(np.mean((x @ coef - history.to_numpy()) ** 2))
            if best is None or error < best[0]:
                best = (error, key, coef)
        self.best = best
        return self

    def predict(self, history: pd.Series, when: date) -> float:
        _, key, coef = self.best
        return float(self._design(pd.DatetimeIndex([when]), key) @ coef)


class LightGbm:
    name = "lightgbm"

    def __init__(self, features: pd.DataFrame):
        self.features = features
        self.model = None

    def fit(self, history: pd.Series):
        import lightgbm as lgb

        x = self.features.reindex(history.index)
        params = {"objective": "huber", "alpha": 3.0, "learning_rate": 0.05, "num_leaves": 7, "min_data_in_leaf": 10,
                  "lambda_l2": 1.0, "seed": SEED, "deterministic": True, "force_row_wise": True, "verbose": -1,
                  "num_threads": 2}
        self.model = lgb.train(params, lgb.Dataset(x, label=history.to_numpy()), num_boost_round=150)
        return self

    def predict(self, history: pd.Series, when: date) -> float:
        return float(self.model.predict(self.features.reindex(pd.DatetimeIndex([when])))[0])


class Gru:
    name = "gru"

    def __init__(self, loads: pd.DataFrame, epochs: int = 60):
        self.loads = loads.fillna(0.0)
        self.epochs = epochs
        self.network = None
        self.scale = None

    def _sequence(self, when) -> np.ndarray:
        end = pd.Timestamp(when) - timedelta(days=1)
        window = self.loads.loc[end - timedelta(days=SEQUENCE_DAYS - 1):end]
        values = window.reindex(pd.date_range(end - timedelta(days=SEQUENCE_DAYS - 1), end)).fillna(0.0).to_numpy()
        return values / self.scale

    def fit(self, history: pd.Series):
        import torch
        from torch import nn

        torch.manual_seed(SEED)
        self.scale = np.maximum(self.loads.to_numpy().std(axis=0), 1.0)
        x = torch.tensor(np.stack([self._sequence(d) for d in history.index]), dtype=torch.float32)
        y = torch.tensor(history.to_numpy(), dtype=torch.float32).unsqueeze(1)
        self.mean = float(history.mean())

        class Net(nn.Module):
            def __init__(self):
                super().__init__()
                self.gru = nn.GRU(2, 8, batch_first=True)
                self.head = nn.Linear(8, 1)

            def forward(self, sequence):
                _, hidden = self.gru(sequence)
                return self.head(hidden[-1])

        self.network = Net()
        optimizer = torch.optim.AdamW(self.network.parameters(), lr=0.01, weight_decay=1e-2)
        loss_fn = nn.HuberLoss(delta=3.0)
        for _ in range(self.epochs):
            optimizer.zero_grad()
            loss = loss_fn(self.network(x) + self.mean, y)
            loss.backward()
            optimizer.step()
        return self

    def predict(self, history: pd.Series, when: date) -> float:
        import torch

        with torch.no_grad():
            value = self.network(torch.tensor(self._sequence(when)[None], dtype=torch.float32))
        return float(value.item() + self.mean)


def run(inputs: ForecastInput, min_train: int = 40, factories: dict | None = None) -> dict:
    loads = inputs.loads.sort_index()
    # one extra zero-load day so "tomorrow" has features (they only use earlier days)
    full_range = pd.date_range(loads.index.min(), loads.index.max() + timedelta(days=1))
    loads = loads.reindex(full_range).fillna(0.0)
    targets = inputs.targets.sort_index()
    targets = targets.groupby(level=0).mean()
    features = load_features(loads)
    factories = factories or {
        "banister": lambda: Banister(loads),
        "busso": lambda: Banister(loads, variable=True),
        "lightgbm": lambda: LightGbm(features),
        "gru": lambda: Gru(loads),
    }
    baselines = {"persistence": Persistence(), "mean": Mean()}
    predictions = {name: [] for name in [*baselines, *factories]}
    actual = []
    fitted = {}
    for i in range(min_train, len(targets)):
        when = targets.index[i]
        history = targets.iloc[:i]
        if (i - min_train) % REFIT_EVERY == 0:
            fitted = {name: factory().fit(history) for name, factory in factories.items()}
        actual.append(float(targets.iloc[i]))
        for name, baseline in baselines.items():
            predictions[name].append(baseline.predict(history, when))
        for name, model in fitted.items():
            predictions[name].append(model.predict(history, when))

    metrics = {}
    for name, values in predictions.items():
        if values:
            errors = np.abs(np.array(values) - np.array(actual))
            metrics[name] = {"mae": round(float(errors.mean()), 3), "n": len(values)}
    result = {"modelVersion": MODEL_VERSION, "target": "cardiacCostBpm", "sessions": int(len(targets)),
              "algorithms": metrics, "champion": None, "trusted": False, "next": None}
    if not metrics or "persistence" not in metrics:
        return result
    champion = min(metrics, key=lambda name: metrics[name]["mae"])
    baseline = min(metrics[name]["mae"] for name in baselines if name in metrics)
    trusted = champion not in baselines and metrics[champion]["mae"] <= baseline * (1 - MIN_IMPROVEMENT)
    result.update(champion=champion, trusted=bool(trusted))
    if trusted:
        tomorrow = loads.index.max()
        model = factories[champion]().fit(targets)
        result["next"] = {"date": tomorrow.date().isoformat(), "value": round(model.predict(targets, tomorrow), 2)}
    return result
