# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- Branch `feat/form-monitoring` (on top of `feat/ml-day-form`, neither merged), last feature commit `8ab6ab0` (morning resting HR in training state).
- Next: user confirms meter-failure proposals in Settings → Sensors; then decide merge of both branches into `master`.
- Blockers: none in code; see Open for data waits.

## Recently finished (newest first)

- 2026-09-27 — Form monitoring v2: sensor quality, session RPE + check-in, HR↔power model, fitness tab, training state, load forecast, 6-week blocks (`docs/FORM_MONITORING_SCIENCE.md`).
- 2026-09-26 — Day-form ML sidecar `ml/` (job `FORM_MODEL`, `/api/v2/form/*`, Analysis → Day form).
- 2026-09-26 — Settings in tabs (`features/settings`), athlete profile form, AI style/language.
- 2026-09-26 — i18n PL/EN for the whole frontend.
- 2026-09-24 — trainer cockpit: BLE HR + FTMS, ride recording → FIT export.

## Open

- Monitoring v2 data waits: meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) to confirm; Strava metadata job resuming (API limit); Garmin export import needs a real export; block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next stages: 1b more comparison points from streams, Garmin HRV/sleep, post-ride rating; 2 forecast tomorrow's form from load sequence into Today; 3 which blocks raised the form trend.
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- AI providers other than Ollama untested live (no keys).
- Backend legacy without UI (list in `FEATURE_MAP.md`) — remove or wire up.
- i18n: rule-based backend text still Polish only — needs an `Accept-Language`-aware backend.
