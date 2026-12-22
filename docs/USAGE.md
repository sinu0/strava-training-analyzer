# Usage

[← README](../README.md)

The UI is in Polish (default) and English; Polish labels are given in parentheses.

## First run

1. Open http://localhost (Docker) or http://localhost:5173 (dev mode).
2. **Settings** (Ustawienia) → enter Client ID / Secret if they are not in `.env` → **Connect with Strava** (Połącz ze Stravą) → approve access in Strava.
3. **More → Data & jobs** (Więcej → Dane i zadania) → **Full import** (Pełny import). The first import can take a while: Strava allows 100 requests / 15 min and 1000 / day. When the limit is hit, the job resumes on its own later.
4. Metrics are calculated automatically after import. New activities come in via the sync button in the top bar and automatic sync every 30 min.

**Data & jobs** shows the stage, attempts and errors of every job; failed jobs can be resumed.

## Screens

| Screen | Contents |
|---|---|
| **Today** (Dzisiaj) `/` | recommendation for the day with evidence, data quality, load, latest activity, next workout |
| **History** (Historia) `/activities` | list, calendar and map with shared filters; activity detail: overview, analysis, laps, segments |
| **Analysis** (Analiza) `/analytics` | period comparison, load and recovery (CTL/ATL/TSB), power and durability, day form (ML model, optional) |
| **Plan** `/training` | calendar, workout library, load scenario; start a workout on the trainer |
| **Routes** (Trasy) `/routes` | route planner: loop generator, own-road heatmap, elevation profile |
| **More** (Więcej) `/more` | weather, segments, profile and records, health, weight, data & jobs, settings |

Missing data is shown explicitly ("no measurement"), never as zero.

## Day form (optional ML model)

With `ML_ENABLED=true` and the `ml` compose profile, the app trains a small model on your own segment efforts: for every effort it predicts your speed (and measured power) from earlier efforts on that segment, wind, temperature, heart rate and fatigue within the ride. The difference between actual and expected, averaged over a ride and compared with your norm from the previous 90 days, marks good and off days. Each month is scored by a model trained only on earlier data, and the model is used only if it beats the plain "my usual time on this segment" baseline.

Where: **Analysis → Day form** (daily chart, best and weakest rides, model card), the activity overview (form card with per-segment breakdown) and **Data & jobs** (train again). The model retrains automatically after an import brings new rides.

## Fitness, training state and sensors (optional ML model)

- **Rate every activity (RPE).** After an import, a dialog asks how hard the session was (CR-10). It cannot be skipped; you can change the rating later on the activity page. The rating tells better form apart from overload.
- **Morning check-in** on Today: sleep, legs, motivation, soreness (20 seconds).
- **Analysis → Fitness:** power at 80% HRmax and heart rate at 200 W from a heart-rate model of your rides, compared with a fixed reference period (your first weeks with a trusted power meter); heart-rate response time τ, virtual LT1/LT2, the training state, a load-based forecast (only shown when it beats simple baselines) and 6-week training blocks.
- **Settings → Sensors:** periods when your power meter or HR strap was reliable, suspect or broken; confirm or reject periods the app detected from climbs; each activity page shows its sensor trust and lets you override it.

The science behind every rule: [FORM_MONITORING_SCIENCE.md](FORM_MONITORING_SCIENCE.md).

## Trainer mode

Open a scheduled workout from **Plan** and start the player. Bluetooth connection to the trainer and HR strap, ERG mode and ride recording are described in [WORKOUT_EXECUTION_PWA.md](WORKOUT_EXECUTION_PWA.md).

Control modes in the player (Sterowanie):

- **ERG** — the trainer holds the workout's power; − and + change the intensity.
- **Opór** (resistance) and **Wolna** (free) — you set the power with gears and cadence.
- **Tętno** (heart rate) — the power follows your pulse to the bpm you choose with − and +.
- **Trasa** (route) — the trainer follows the gradient of a saved route or one of your past outdoor rides; − and + change the difficulty (share of the real gradient). Saved routes need Valhalla for elevation (compose profile `maps`); past rides work without it. Best on a free ride: Plan → Library → "Jazda swobodna".
