"""Regressors for the day-form model.

Every model predicts a *delta* on top of an offset (the segment's median from earlier rides, or the
training mean when the segment is new). The baseline predicts no delta, so "beats the baseline" means
"explains more than just comparing with my usual time on this segment".
"""
from __future__ import annotations

import numpy as np
import pandas as pd

SEED = 42


class BaselineModel:
    name = "baseline"

    def fit(self, frame: pd.DataFrame, delta: np.ndarray) -> "BaselineModel":
        return self

    def predict(self, frame: pd.DataFrame) -> np.ndarray:
        return np.zeros(len(frame))


class LightGbmModel:
    name = "lightgbm"

    def __init__(self, features: list[str]):
        self.features = features
        self.model = None
        self.gear_categories: list[str] = []

    def _matrix(self, frame: pd.DataFrame) -> pd.DataFrame:
        matrix = frame[self.features].astype(float).copy()
        matrix["gear"] = pd.Categorical(frame["gear"], categories=self.gear_categories)
        return matrix

    def fit(self, frame: pd.DataFrame, delta: np.ndarray) -> "LightGbmModel":
        import lightgbm as lgb

        self.gear_categories = sorted(frame["gear"].dropna().unique().tolist())
        params = {
            "objective": "huber",
            "alpha": 0.05,
            "learning_rate": 0.03,
            "num_leaves": 15,
            "min_data_in_leaf": 30,
            "bagging_fraction": 0.8,
            "bagging_freq": 1,
            "feature_fraction": 0.8,
            "lambda_l2": 1.0,
            "seed": SEED,
            "deterministic": True,
            "force_row_wise": True,
            "num_threads": 4,
            "verbose": -1,
        }
        dataset = lgb.Dataset(self._matrix(frame), label=delta, categorical_feature=["gear"], free_raw_data=True)
        self.model = lgb.train(params, dataset, num_boost_round=300)
        return self

    def predict(self, frame: pd.DataFrame) -> np.ndarray:
        return self.model.predict(self._matrix(frame))


class MlpModel:
    """Small feed-forward network with learned segment and bike embeddings (PyTorch, CPU)."""

    name = "mlp"

    def __init__(self, features: list[str], epochs: int = 40, batch_size: int = 256):
        self.features = features
        self.epochs = epochs
        self.batch_size = batch_size
        self.network = None
        self.medians: pd.Series | None = None
        self.means: pd.Series | None = None
        self.scales: pd.Series | None = None
        self.segment_index: dict[int, int] = {}
        self.gear_index: dict[str, int] = {}

    def _numeric(self, frame: pd.DataFrame) -> np.ndarray:
        values = frame[self.features].astype(float)
        missing = values.isna().astype(float).to_numpy()
        filled = values.fillna(self.medians)
        scaled = ((filled - self.means) / self.scales).to_numpy()
        return np.concatenate([np.nan_to_num(scaled), missing], axis=1).astype(np.float32)

    def _indices(self, frame: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
        # index 0 = segment/bike never seen in training
        segments = frame["segmentId"].map(lambda value: self.segment_index.get(int(value), 0)).to_numpy()
        gears = frame["gear"].map(lambda value: self.gear_index.get(value, 0)).to_numpy()
        return segments.astype(np.int64), gears.astype(np.int64)

    def fit(self, frame: pd.DataFrame, delta: np.ndarray) -> "MlpModel":
        import torch
        from torch import nn

        torch.manual_seed(SEED)
        torch.set_num_threads(max(1, min(4, torch.get_num_threads())))
        values = frame[self.features].astype(float)
        self.medians = values.median().fillna(0.0)
        filled = values.fillna(self.medians)
        self.means = filled.mean()
        self.scales = filled.std().replace(0, 1.0).fillna(1.0)
        # segments seen at least twice get their own embedding, the rest share "unknown"
        counts = frame["segmentId"].value_counts()
        self.segment_index = {int(seg): i + 1 for i, seg in enumerate(sorted(counts[counts >= 2].index))}
        self.gear_index = {gear: i + 1 for i, gear in enumerate(sorted(frame["gear"].dropna().unique()))}

        numeric = torch.tensor(self._numeric(frame))
        segments, gears = (torch.tensor(array) for array in self._indices(frame))
        target = torch.tensor(np.asarray(delta, dtype=np.float32)).unsqueeze(1)

        self.network = _Network(numeric.shape[1], len(self.segment_index) + 1, len(self.gear_index) + 1)
        optimizer = torch.optim.AdamW(self.network.parameters(), lr=3e-3, weight_decay=1e-3)
        loss_fn = nn.HuberLoss(delta=0.05)
        generator = torch.Generator().manual_seed(SEED)
        rows = numeric.shape[0]
        self.network.train()
        for _ in range(self.epochs):
            order = torch.randperm(rows, generator=generator)
            for start in range(0, rows, self.batch_size):
                batch = order[start:start + self.batch_size]
                optimizer.zero_grad()
                loss = loss_fn(self.network(numeric[batch], segments[batch], gears[batch]), target[batch])
                loss.backward()
                optimizer.step()
        self.network.eval()
        return self

    def predict(self, frame: pd.DataFrame) -> np.ndarray:
        import torch

        numeric = torch.tensor(self._numeric(frame))
        segments, gears = (torch.tensor(array) for array in self._indices(frame))
        with torch.no_grad():
            return self.network(numeric, segments, gears).squeeze(1).numpy().astype(float)


def _Network(numeric_width: int, segment_count: int, gear_count: int):
    import torch
    from torch import nn

    class Network(nn.Module):
        def __init__(self):
            super().__init__()
            self.segment = nn.Embedding(segment_count, 4)
            self.gear = nn.Embedding(gear_count, 2)
            nn.init.zeros_(self.segment.weight)
            nn.init.zeros_(self.gear.weight)
            self.body = nn.Sequential(
                nn.Linear(numeric_width + 6, 32),
                nn.SiLU(),
                nn.Dropout(0.1),
                nn.Linear(32, 16),
                nn.SiLU(),
                nn.Linear(16, 1),
            )

        def forward(self, numeric, segments, gears):
            return self.body(torch.cat([numeric, self.segment(segments), self.gear(gears)], dim=1))

    return Network()
