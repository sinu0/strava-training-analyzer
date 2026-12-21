"""Personal heart-rate model driven by convolved pedal power (de Leeuw et al. 2022, Data Min Knowl Disc).

HR(t) = HR0 + a*P + b*P^2 + c*P^3 + d*(temp - 15), with P the pedal power convolved with an
exponential kernel h(i) = exp(-i/tau): heart rate follows power with a lag of about tau seconds.
For every day with a ride the model is fitted on the rides of the previous window; tau is chosen by
cross-validation over rides. Fitness markers follow from the fitted curve:
  * tau (recuperation time, lower = fitter), HR at reference powers,
  * power at 80% / 90% HRmax (a virtual LSCT, Lamberts et al. 2011),
  * virtual LT1 / LT2 as deflection points of the S-curve (paper eqs. 5-9).
Each ride also gets an out-of-sample cardiac cost: its mean HR minus the HR predicted by the model of
the preceding window (bpm; negative = the heart worked less than usual for that power).

Heart-rate *level* differs between rides by several bpm (hydration, heat, fatigue) - that difference
is the cardiac-cost signal, not model error. Tau and the curve shape are therefore chosen on
within-ride variation (ride-demeaned, cross-validated over held-out rides); the ride-level spread is
reported separately as the SD of ride offsets.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd

MODEL_VERSION = "hr-model-6"
TAU_GRID = tuple(range(10, 130, 10))
REFERENCE_TEMP_C = 15.0
POWER_SCALE = 100.0
REFERENCE_POWERS = (150, 200, 250)
DURABILITY_BINS_KJ = ((0, 1000), (1000, 2000), (2000, None))
BIN_WATTS = 10
# windows whose within-ride CV R^2 is below this cannot explain HR from power (too little data, bad meter)
MIN_RELIABLE_R2 = 0.3


@dataclass
class Ride:
    id: str
    day: date
    step_sec: float
    power: np.ndarray
    hr: np.ndarray
    usable: np.ndarray
    kj: np.ndarray
    temp_c: float | None
    weight: float
    breaks: np.ndarray | None = None
    indoor: bool = False


def convolve(power: np.ndarray, usable_break: np.ndarray, tau: float, step_sec: float) -> np.ndarray:
    """Exponentially weighted power; the kernel restarts after a break (not-usable gap)."""
    alpha = 1.0 - np.exp(-step_sec / tau)
    out = np.empty_like(power, dtype=float)
    level = None
    for i, value in enumerate(power):
        if level is None or usable_break[i]:
            level = float(value)
        else:
            level = level + alpha * (float(value) - level)
        out[i] = level
    return out


def _design(p: np.ndarray, temp: np.ndarray, indoor: np.ndarray | None = None) -> np.ndarray:
    """[1, P, P^2, P^3, temp - 15, indoor]: indoor rides (trainer power, fan cooling) get their own offset."""
    x = p / POWER_SCALE
    indoor = np.zeros_like(x) if indoor is None else indoor.astype(float)
    return np.column_stack([np.ones_like(x), x, x ** 2, x ** 3, temp - REFERENCE_TEMP_C, indoor])


def _balance_weights(p: np.ndarray) -> np.ndarray:
    """Inverse frequency of each 10 W bin: rare high powers weigh as much as common moderate ones."""
    bins = np.round(p / BIN_WATTS).astype(int)
    _, inverse, counts = np.unique(bins, return_inverse=True, return_counts=True)
    weights = 1.0 / counts[inverse]
    return weights / weights.mean()


_CONVOLVED: dict[tuple[str, float], np.ndarray] = {}


def convolved(ride: Ride, tau: float) -> np.ndarray:
    """Convolved power of a ride, cached per (ride, tau) because every window reuses it."""
    key = (ride.id, tau)
    if key not in _CONVOLVED:
        # the kernel restarts only after real stops; rejected samples are excluded from the fit, not from the kernel
        if ride.breaks is not None:
            breaks = ride.breaks
        else:
            breaks = np.concatenate([[True], ~ride.usable[:-1] & ride.usable[1:]]) if len(ride.usable) else ride.usable
        _CONVOLVED[key] = convolve(ride.power, breaks, tau, ride.step_sec)
    return _CONVOLVED[key]


def _rows(rides: list[Ride], tau: float):
    ps, hrs, temps, groups, weights, indoors = [], [], [], [], [], []
    for index, ride in enumerate(rides):
        pconv = convolved(ride, tau)
        mask = ride.usable
        if not mask.any():
            continue
        ps.append(pconv[mask])
        hrs.append(ride.hr[mask].astype(float))
        temps.append(np.full(mask.sum(), ride.temp_c if ride.temp_c is not None else REFERENCE_TEMP_C))
        groups.append(np.full(mask.sum(), index))
        weights.append(np.full(mask.sum(), ride.weight))
        indoors.append(np.full(mask.sum(), 1.0 if ride.indoor else 0.0))
    if not ps:
        return None
    return (np.concatenate(ps), np.concatenate(hrs), np.concatenate(temps), np.concatenate(groups),
            np.concatenate(weights), np.concatenate(indoors))


def _fit(p, hr, temp, weights, indoor=None) -> np.ndarray | None:
    w = _balance_weights(p) * weights
    if len(p) < 50 or w.sum() <= 0:
        return None
    x = _design(p, temp, indoor)
    if indoor is None or indoor.min() == indoor.max():
        x = x.copy()
        x[:, 5] = 0.0  # no indoor/outdoor contrast in this window: the offset is not identifiable
    sw = np.sqrt(w)
    coef, *_ = np.linalg.lstsq(x * sw[:, None], hr * sw, rcond=None)
    return coef


def _predict(coef: np.ndarray, p: np.ndarray, temp: np.ndarray, indoor: np.ndarray | None = None) -> np.ndarray:
    return _design(p, temp, indoor) @ coef


def _r2(hr, predicted) -> float:
    total = np.sum((hr - hr.mean()) ** 2)
    return float(1 - np.sum((hr - predicted) ** 2) / total) if total > 0 else 0.0


def _demean(values: np.ndarray, groups: np.ndarray) -> np.ndarray:
    out = values.astype(float).copy()
    for group in np.unique(groups):
        mask = groups == group
        out[mask] -= out[mask].mean(axis=0)
    return out


def _within_fit(p, hr, groups, weights) -> np.ndarray | None:
    """Slopes of the cubic on ride-demeaned data (per-ride intercepts absorbed)."""
    x = _design(p, np.full_like(p, REFERENCE_TEMP_C))[:, 1:4]
    xd = _demean(x, groups)
    hd = _demean(hr, groups)
    w = _balance_weights(p) * weights
    if len(p) < 50 or w.sum() <= 0:
        return None
    sw = np.sqrt(w)
    slopes, *_ = np.linalg.lstsq(xd * sw[:, None], hd * sw, rcond=None)
    return slopes


def choose_tau(rides: list[Ride], folds: int = 5) -> tuple[float, float] | None:
    """Tau with the best cross-validated within-ride R^2 (folds by ride, no leakage within a ride)."""
    best = None
    for tau in TAU_GRID:
        rows = _rows(rides, tau)
        if rows is None:
            continue
        p, hr, temp, groups, weights, _ = rows
        unique = np.unique(groups)
        k = min(folds, len(unique))
        if k < 2:
            continue
        scores = []
        for fold in range(k):
            test = np.isin(groups, unique[fold::k])
            slopes = _within_fit(p[~test], hr[~test], groups[~test], weights[~test])
            if slopes is None or test.sum() < 20:
                continue
            x = _design(p[test], temp[test])[:, 1:4]
            predicted = _demean(x @ slopes, groups[test])
            actual = _demean(hr[test], groups[test])
            scores.append(_r2(actual, predicted))
        if scores:
            score = float(np.mean(scores))
            if best is None or score > best[1]:
                best = (float(tau), score)
    return best


def ride_offset_sd(rides: list[Ride], tau: float, coef: np.ndarray) -> float | None:
    offsets = []
    for ride in rides:
        if ride.usable.any():
            pconv = convolved(ride, tau)[ride.usable]
            temp = np.full(len(pconv), ride.temp_c if ride.temp_c is not None else REFERENCE_TEMP_C)
            indoor = np.full(len(pconv), 1.0 if ride.indoor else 0.0)
            offsets.append(float(np.mean(ride.hr[ride.usable] - _predict(coef, pconv, temp, indoor))))
    return float(np.std(offsets)) if len(offsets) >= 2 else None


def _hr_at(coef, power: float) -> float:
    return float(_predict(coef, np.array([power], dtype=float), np.array([REFERENCE_TEMP_C]))[0])


def _power_at_hr(coef, target_hr: float, p_min: float, p_max: float) -> float | None:
    grid = np.linspace(p_min, p_max, 400)
    hr = _predict(coef, grid, np.full_like(grid, REFERENCE_TEMP_C))
    above = np.nonzero(hr >= target_hr)[0]
    if len(above) == 0 or above[0] == 0:
        return None
    i = above[0]
    # linear interpolation between the bracketing grid points
    return float(grid[i - 1] + (target_hr - hr[i - 1]) * (grid[i] - grid[i - 1]) / (hr[i] - hr[i - 1]))


def _deflection(coef, p_from: float, p_to: float) -> float | None:
    """Point of the S-curve farthest from the chord between p_from and p_to (paper eqs. 5-9)."""
    if p_to <= p_from:
        return None
    slope = (_hr_at(coef, p_to) - _hr_at(coef, p_from)) / (p_to - p_from)
    # dHR/dP in watts: (a + 2b x + 3c x^2) / POWER_SCALE with x = P / POWER_SCALE
    a, b, c = coef[1], coef[2], coef[3]
    roots = np.roots([3 * c, 2 * b, a - slope * POWER_SCALE])
    candidates = [float(r.real) * POWER_SCALE for r in roots if abs(r.imag) < 1e-9]
    inside = [value for value in candidates if p_from < value < p_to]
    return inside[0] if inside else None


def fitness_markers(coef, p: np.ndarray, hr_max: float | None) -> dict:
    p_min, p_max = float(np.percentile(p, 5)), float(np.percentile(p, 99))
    p_lin = (p_min + p_max) / 2
    markers = {f"hrAt{power}": round(_hr_at(coef, power), 1) if p_min <= power <= p_max * 1.1 else None
               for power in REFERENCE_POWERS}
    markers["pLt1"] = _round(_deflection(coef, p_min, p_lin))
    markers["pLt2"] = _round(_deflection(coef, p_lin, p_max))
    if hr_max:
        markers["pAt80HrMax"] = _round(_power_at_hr(coef, 0.8 * hr_max, p_min, p_max * 1.1))
        markers["pAt90HrMax"] = _round(_power_at_hr(coef, 0.9 * hr_max, p_min, p_max * 1.1))
    else:
        markers["pAt80HrMax"] = markers["pAt90HrMax"] = None
    return markers


def _round(value: float | None, digits: int = 1) -> float | None:
    return None if value is None or not np.isfinite(value) else round(float(value), digits)


def estimate_hr_max(rides: list[Ride]) -> float | None:
    """Highest 30-second mean HR seen (a floor for HRmax when the profile has none)."""
    best = None
    for ride in rides:
        window = max(1, int(round(30 / ride.step_sec)))
        hr = pd.Series(np.where(ride.usable, ride.hr.astype(float), np.nan))
        value = hr.rolling(window, min_periods=window).mean().max()
        if pd.notna(value):
            best = float(value) if best is None or value > best else best
    return best


def run(rides: list[Ride], window_days: int = 21, min_rides: int = 3, min_minutes: float = 90,
        hr_max: float | None = None) -> dict:
    _CONVOLVED.clear()
    rides = sorted(rides, key=lambda ride: ride.day)
    hr_max = hr_max or estimate_hr_max(rides)
    days_out, rides_out = [], []
    for day in sorted({ride.day for ride in rides}):
        window_start = day - timedelta(days=window_days)
        prior = [r for r in rides if window_start <= r.day < day]
        current = [r for r in rides if window_start < r.day <= day]
        daily = _daily(current, day, min_rides, min_minutes, hr_max)
        if daily is not None:
            days_out.append(daily)
        prior_fit = _window_fit(prior, min_rides, min_minutes)
        kinds = {r.indoor for r in prior}
        for ride in (r for r in rides if r.day == day):
            # the indoor offset is fitted only from a window holding both kinds: the first trainer ride after an
            # outdoor autumn, judged by the outdoor model, read as "lower HR at power" (adaptation)
            rides_out.append(_ride_cost(ride, prior_fit if ride.indoor in kinds else None))
    return {"modelVersion": MODEL_VERSION, "hrMax": _round(hr_max), "days": days_out, "rides": rides_out}


def _enough(rides: list[Ride], min_rides: int, min_minutes: float) -> bool:
    minutes = sum(ride.usable.sum() * ride.step_sec for ride in rides) / 60
    return len(rides) >= min_rides and minutes >= min_minutes


def _window_fit(rides: list[Ride], min_rides: int, min_minutes: float):
    if not _enough(rides, min_rides, min_minutes):
        return None
    chosen = choose_tau(rides)
    if chosen is None:
        return None
    tau, cv_r2 = chosen
    rows = _rows(rides, tau)
    if rows is None:
        return None
    p, hr, temp, _, weights, indoor = rows
    coef = _fit(p, hr, temp, weights, indoor)
    return None if coef is None else (tau, cv_r2, coef, p)


def _daily(rides, day, min_rides, min_minutes, hr_max):
    fit = _window_fit(rides, min_rides, min_minutes)
    if fit is None:
        return None
    tau, cv_r2, coef, p = fit
    spread = ride_offset_sd(rides, tau, coef)
    return {"date": day.isoformat(), "tau": tau, "r2": round(cv_r2, 3), "rides": len(rides),
            "rideOffsetSd": _round(spread, 2),
            "trustWeight": round(float(np.mean([r.weight for r in rides])), 2), **fitness_markers(coef, p, hr_max)}


def _ride_cost(ride: Ride, prior_fit) -> dict:
    result = {"id": ride.id, "residualBpm": None, "durability": []}
    if prior_fit is None or not ride.usable.any():
        return result
    tau, cv_r2, coef, _ = prior_fit
    if cv_r2 < MIN_RELIABLE_R2:
        return result
    pconv = convolved(ride, tau)
    temp = np.full(len(pconv), ride.temp_c if ride.temp_c is not None else REFERENCE_TEMP_C)
    indoor = np.full(len(pconv), 1.0 if ride.indoor else 0.0)
    residual = ride.hr.astype(float) - _predict(coef, pconv, temp, indoor)
    mask = ride.usable
    result["residualBpm"] = _round(float(residual[mask].mean()), 2)
    for low, high in DURABILITY_BINS_KJ:
        in_bin = mask & (ride.kj >= low) & (True if high is None else ride.kj < high)
        if in_bin.sum() * ride.step_sec >= 300:
            result["durability"].append({"fromKj": low, "toKj": high, "residualBpm": _round(float(residual[in_bin].mean()), 2),
                                         "minutes": round(float(in_bin.sum() * ride.step_sec / 60), 1)})
    return result
