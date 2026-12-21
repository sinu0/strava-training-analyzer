from datetime import date, timedelta

import numpy as np
from fastapi.testclient import TestClient

from app import hr_model
from app.hr_model import Ride
from app.main import app

TRUE_TAU = 40.0
STEP = 5.0


def true_hr(pconv, fitness_shift=0.0, temp=15.0):
    x = pconv / 100.0
    return 60 + 42 * x - 2.0 * x ** 2 - 0.9 * x ** 3 - fitness_shift + 0.4 * (temp - 15)


def synthetic_ride(ride_id, day, rng, fitness_shift=0.0, temp=15.0, minutes=60):
    n = int(minutes * 60 / STEP)
    blocks = rng.choice([120, 170, 220, 270, 320], size=n // 36 + 1)
    power = np.repeat(blocks, 36)[:n].astype(float) + rng.normal(0, 8, n)
    usable = np.ones(n, dtype=bool)
    usable[: int(90 / STEP)] = False
    breaks = np.concatenate([[True], np.zeros(n - 1, dtype=bool)])
    pconv = hr_model.convolve(power, breaks, TRUE_TAU, STEP)
    hr = true_hr(pconv, fitness_shift, temp) + rng.normal(0, 1.5, n)
    kj = np.cumsum(power * STEP) / 1000
    return Ride(ride_id, day, STEP, power, hr, usable, kj, temp, 1.0)


def rides_over(days, shift_after=None, shift=0.0, seed=4):
    rng = np.random.default_rng(seed)
    start = date(2025, 7, 1)
    result = []
    for i in range(days):
        day = start + timedelta(days=i * 2)
        applied = shift if shift_after is not None and i >= shift_after else 0.0
        result.append(synthetic_ride(f"r{i}", day, rng, fitness_shift=applied, temp=10 + (i % 3) * 5))
    return result


def test_convolution_matches_exponential_kernel_steady_state():
    power = np.full(200, 250.0)
    out = hr_model.convolve(power, np.zeros(200, dtype=bool), 40, 5)
    assert abs(out[-1] - 250) < 1e-6


def test_recovers_recuperation_time_and_curve():
    rides = rides_over(8)

    tau, r2 = hr_model.choose_tau(rides)

    assert abs(tau - TRUE_TAU) <= 10
    assert r2 > 0.9


def test_daily_markers_and_out_of_sample_cardiac_cost():
    rides = rides_over(20, shift_after=14, shift=6.0)

    result = hr_model.run(rides, window_days=21, min_rides=3, min_minutes=90, hr_max=170)

    days = result["days"]
    assert days, "expected daily markers once three rides are in the window"
    first = days[0]
    expected_hr200 = true_hr(np.array([200.0]))[0]
    assert abs(first["hrAt200"] - expected_hr200) < 2.5
    # 80% of 170 = 136 bpm is reached at ~260 W on the synthetic curve
    assert 230 < first["pAt80HrMax"] < 290
    assert first["pLt1"] is not None and first["pLt2"] is not None and first["pLt1"] < first["pLt2"]
    costs = {ride["id"]: ride["residualBpm"] for ride in result["rides"]}
    assert costs["r0"] is None  # no earlier rides to compare with
    # rides after the fitness gain need ~6 bpm less than the model of the preceding weeks
    assert costs["r14"] < -4
    assert abs(costs["r10"]) < 1.5


def test_durability_bins_follow_cumulative_work():
    rides = rides_over(6)
    result = hr_model.run(rides, hr_max=190)
    last = result["rides"][-1]
    assert [bin_["fromKj"] for bin_ in last["durability"]][0] == 0


def test_hr_max_is_estimated_when_missing():
    rides = rides_over(4)
    assert hr_model.estimate_hr_max(rides) > 100


def test_api_contract():
    client = TestClient(app)
    rng = np.random.default_rng(1)
    ride = synthetic_ride("a", date(2025, 7, 1), rng, minutes=20)
    payload = {"rides": [{"id": "a", "date": "2025-07-01", "stepSec": STEP, "power": ride.power.tolist(),
                          "hr": ride.hr.tolist(), "usable": ride.usable.tolist(), "kj": ride.kj.tolist(),
                          "tempC": 15.0, "weight": 1.0}],
               "config": {"windowDays": 21, "minRides": 3, "minMinutes": 90, "hrMax": 190}}

    response = client.post("/v1/hr-model/rolling", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["modelVersion"] == hr_model.MODEL_VERSION
    assert body["days"] == []
    assert body["rides"][0]["residualBpm"] is None


def test_rejected_samples_do_not_restart_the_kernel():
    rng = np.random.default_rng(9)
    clean = [synthetic_ride(f"c{i}", date(2025, 7, 1) + timedelta(days=i), rng) for i in range(6)]
    holey = []
    for ride in clean:
        usable = ride.usable.copy()
        usable[::7] = False  # scattered rejected samples, no real stop
        breaks = np.zeros(len(usable), dtype=bool)
        breaks[0] = True
        holey.append(Ride(ride.id, ride.day, ride.step_sec, ride.power, ride.hr, usable, ride.kj, ride.temp_c,
                          ride.weight, breaks))

    hr_model._CONVOLVED.clear()
    tau, r2 = hr_model.choose_tau(holey)

    assert abs(tau - TRUE_TAU) <= 10
    assert r2 > 0.9


def test_indoor_offset_does_not_leak_into_cardiac_cost():
    rng = np.random.default_rng(12)
    rides = []
    start = date(2025, 7, 1)
    for i in range(12):
        ride = synthetic_ride(f"x{i}", start + timedelta(days=i * 2), rng)
        indoor = i % 2 == 1
        hr = ride.hr - (4.0 if indoor else 0.0)  # trainer rides read 4 bpm lower at the same power
        rides.append(Ride(ride.id, ride.day, ride.step_sec, ride.power, hr, ride.usable, ride.kj, ride.temp_c,
                          ride.weight, None, indoor))

    result = hr_model.run(rides, hr_max=170)

    costs = [ride["residualBpm"] for ride in result["rides"][6:] if ride["residualBpm"] is not None]
    assert costs and max(abs(cost) for cost in costs) < 1.5


def test_a_first_trainer_ride_after_outdoor_rides_has_no_cardiac_cost():
    rng = np.random.default_rng(13)
    start = date(2025, 9, 1)
    rides = [synthetic_ride(f"o{i}", start + timedelta(days=i * 2), rng) for i in range(10)]
    trainer = synthetic_ride("t", start + timedelta(days=21), rng)
    rides.append(Ride(trainer.id, trainer.day, trainer.step_sec, trainer.power, trainer.hr - 5.0, trainer.usable,
                      trainer.kj, trainer.temp_c, trainer.weight, None, True))

    result = hr_model.run(rides, hr_max=170)

    assert next(ride for ride in result["rides"] if ride["id"] == "t")["residualBpm"] is None

