"""Synthetic segment efforts with a known hidden daily form, wind and heart-rate effects."""
from __future__ import annotations

from datetime import date, timedelta

import numpy as np


def generate(days: int = 540, segments: int = 30, efforts_per_ride: int = 8, seed: int = 7,
             wind_effect: float = 0.02, hr_effect: float = 0.004, form_sd: float = 0.03,
             noise_sd: float = 0.015) -> tuple[list[dict], dict[date, float]]:
    rng = np.random.default_rng(seed)
    base = rng.normal(np.log(8.0), 0.25, segments)
    history: dict[int, list[float]] = {s: [] for s in range(segments)}
    rows, form = [], {}
    start = date(2024, 1, 1)
    counter = 0
    for day in range(0, days, 2):
        ride_date = start + timedelta(days=day)
        form[ride_date] = rng.normal(0, form_sd)
        wind = rng.gamma(2.0, 2.0)
        chosen = rng.choice(segments, size=efforts_per_ride, replace=False)
        ride_rows = []
        for segment in chosen:
            headwind = wind * np.cos(rng.uniform(0, 2 * np.pi))
            heartrate = rng.normal(145, 10)
            log_speed = (base[segment] + form[ride_date] - wind_effect * headwind
                         + hr_effect * (heartrate - 145) + rng.normal(0, noise_sd))
            prior = float(np.median(history[segment][-10:])) if history[segment] else None
            counter += 1
            ride_rows.append({
                "id": f"e{counter}",
                "date": ride_date.isoformat(),
                "segmentId": int(segment),
                "logSpeed": float(log_speed),
                "logPower": None,
                "gear": "bike-a",
                "features": {
                    "priorLogSpeed": prior,
                    "priorCount": len(history[segment]),
                    "distanceM": 1500.0,
                    "averageHeartrate": float(heartrate),
                    "headwindMs": float(headwind),
                    "hourOfDay": 9,
                },
            })
        for row in ride_rows:
            history[row["segmentId"]].append(row["logSpeed"])
        rows.extend(ride_rows)
    return rows, form
