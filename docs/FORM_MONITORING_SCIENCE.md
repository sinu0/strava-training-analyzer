# Form and fatigue monitoring — science and decisions

What the monitoring pipeline measures, which study each rule comes from, and how it was validated on the athlete's own data. Keep this file in sync when a threshold or model changes.

## Pipeline

| Step | Code | What it does |
|---|---|---|
| Sensor quality | `quality/domain/*`, `quality/application/SensorQualityService` | moving-only samples, anomaly flags, climb calibration of the power meter, trust per ride |
| Day form | `form/domain/*`, sidecar `walk_forward.py` | segment efforts vs a walk-forward model of expected speed/power |
| HR model | `domain/hrmodel/*`, sidecar `hr_model.py` | heart rate vs convolved power; fitness markers and cardiac cost per ride |
| Perception | `domain/feedback/*`, check-in | required session RPE, expected-RPE residual, morning Hooper-style check-in |
| Training state | `domain/state/TrainingStateAssessor` | decision matrix over HR-at-power, perception and form |
| Forecast | sidecar `forecast.py` | next session's cardiac cost from load; published only if it beats baselines |
| Training blocks | `domain/state/TrainingBlockAnalyzer` | 6-week blocks vs change of power at 80% HRmax |

## Sources → rules

| Source | Rule in the code |
|---|---|
| de Leeuw et al. 2022, *Data Min Knowl Disc* 37 — personalised HR model for fitness monitoring (Team Jumbo-Visma) | `HR = HR0 + a·P + b·P² + c·P³` with exponentially convolved power; tau grid 10–120 s; LT1/LT2 as deflection points; window of earlier rides (21 days here, 7 for daily-riding pros) |
| Lamberts et al. 2011, *BJSM* — LSCT | virtual LSCT: power at 80% / 90% HRmax as the fitness marker; typical error 1.3–4.4% as the target reliability |
| Decroix, Lamberts & Meeusen 2018, *IJSPP* | overreaching = more power at a fixed HR (lower submaximal HR) **and** higher RPE → RPE is required and decides the state |
| Le Meur et al. 2013, *J Appl Physiol* | multi-signal detection of overreaching (HR changes most discriminating) |
| Bellenger et al. 2016, *Sports Med* | HR recovery / HRV rise with overreaching → a lower HR alone is not "good" |
| Buchheit 2014, *Front Physiol* | submaximal HR at standardised work and resting HR are the most useful HR monitoring tools → elevated morning resting HR (Health page; a Garmin import is not implemented) counts on the strain side of the training state |
| Saw, Main & Gastin 2016, *BJSM* | subjective measures are more sensitive than objective ones → RPE + check-in |
| Foster 2001, *JSCR* | session RPE (CR-10) × minutes = load, also for strength sessions |
| Hooper & Mackinnon 1995 | check-in items: sleep, fatigue/legs, soreness, stress/motivation |
| Hopkins 2000 (reliability, SWC) | changes count only above max(SWC = 0.3 × SD, typical error); EWMA control charts |
| Maunder et al. 2021, *Sports Med* | durability: cardiac cost by cumulative kJ (0–1000, 1000–2000, >2000) |
| Coyle & González-Alonso 2001 | temperature term in the HR model |
| Martin et al. 1998, *J Appl Biomech*; Maier et al. 2017, *IJSM* | climb power check (gravity + rolling + aero); ride suspect beyond ±15%, periods from a rolling median beyond ±8% over ≥ 4 rides / ≥ 7 days, normalised to the trusted period |
| Blocken (drafting reviews) | speed is distorted by drafting — speed-only rides get capped confidence |
| Mujika & Padilla 2000 | after > 28 days without rides the day-form norm restarts |
| Busso 2003; Imbach et al. 2022 (*Sci Rep*); Scarf et al. 2019 | fitness-fatigue models are individual/unstable → walk-forward comparison, publish only when better than baselines |
| Impellizzeri et al. 2020, *IJSPP* | no ACWR |
| Gallo et al. 2023, *Biol Sport* | field MMP is confounded by motivation → submaximal markers first, associations only |

## Validation on the athlete's data (2026-09)

| Check | Result |
|---|---|
| Day form v1 → v3: speed–power agreement per ride | 0.27 → 0.55 (stops removed, indoor/virtual excluded) |
| Day form: split-half reliability | 0.92 |
| Day form: persistence (next ride ≤ 3 d / 4–10 d) | 0.17 / 0.34 |
| Day form: class balance GOOD/BAD | 38 / 37 |
| Day form: relation with TSB | none (−0.10) — the index does not measure load fatigue |
| HR model: within-ride CV R² on trusted data | median 0.68 (2026), 0.67–0.75 on sampled windows |
| HR model: windows with R² < 0 | coincide with the detected meter problem of May 2025 |
| Cardiac cost: persistence (≤ 3 d) | 0.25 |
| Cardiac cost vs TSB / ATL (not model inputs) | +0.31 / −0.24 — lower HR at power after hard days, as in the overreaching literature |
| Power at 80% HRmax | ~200 W (reference, summer 2025) → ~234 W (summer 2026) |
| Forecast (next ride cardiac cost) | Busso 5.78 bpm vs mean 6.19 vs recent 6.76 → published |

## Known limits

- Rider mass history is sparse, so the climb calibration assumes today's weight for old rides; proposals are always confirmed by the user.
- Trainer rides read systematically lower cardiac cost; the HR model has an indoor offset.
- No HRV (Fenix 5). Resting HR is entered on the Health page; there is no Garmin export import in the code.
- Block associations need at least six 6-week blocks with a measured change.
