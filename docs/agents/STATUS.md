# Current status

Short: what is done, what is open. Max ~30 lines — drop older entries (history is in `git log`).

## Recently finished (newest first)

- 2026-09-27 — Form monitoring v2 (branch `feat/form-monitoring`, on top of `feat/ml-day-form`, not merged): sensor quality (moving mask, anomaly detector, climb calibration + drift proposals, reliability periods, Settings → Sensors), required session RPE + morning check-in, HR↔power model (de Leeuw 2022, CV R² ~0.7 on trusted data), fitness tab (power at 80% HRmax vs fixed reference), training state, load forecast (Busso wins, +6.7% vs mean), 6-week blocks. Science: `docs/FORM_MONITORING_SCIENCE.md`.
- 2026-09-26 — Day-form ML model (branch `feat/ml-day-form`): Python sidecar `ml/` (walk-forward LightGBM + PyTorch MLP vs segment-median baseline; first real run: MLP wins both targets, speed error ~9.8% vs baseline ~13.7%), historical weather from Open-Meteo archive, job `FORM_MODEL`, `/api/v2/form/*`, Analysis → Day form tab, activity form card, model card on `/data`.
- 2026-09-26 — Settings rebuilt into tabs (`features/settings`); new: athlete profile form (incl. resting HR, name, date of birth), AI coaching style; preferred AI language (PL/EN) via `/api/v2/ai/settings`.
- 2026-09-26 — i18n PL/EN (`src/i18n`, toggle in TopBar + Settings); whole frontend UI translated (feature `messages.ts` namespaces).
- 2026-09-26 — repo cleanup and agent knowledge (`docs/agents/`), short English README + `docs/*` subpages; obsolete files in `do_usuniecia/` (local, outside git).
- 2026-09-24 — trainer cockpit: Bluetooth HR + FTMS (ERG/resistance, Cycling Power fallback), ride recording → FIT export.
- 2026-09 — `@/ui` design system ("Granger" reference), all screens migrated, `/design-system` catalogue + snapshots.
- 2026-09-10 — hardening: execution timeline v3, power provenance, AI flag matrix, validation report, retry of Strava rate-limited jobs.
- 2026-09-06 — app coherence: athlete day, `null` instead of 0, shared `TrainingLoadService`, OpenAPI contract, E2E against the real API.
- 2026-07 — V2 rebuild (Today/History/Analysis/Plan/More), frontend V3/V4.

## Open

- Monitoring v2: user to confirm detected meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) in Settings → Sensors; Strava metadata job still resuming (daily API limit); Garmin export import (resting HR, sleep from Fenix 5) waits for a real export to verify the format; block associations need ≥ 6 six-week blocks; RPE-based states need ~30 ratings.
- Day form next stages: 1b more comparison points from streams (steady HR/power windows, detected climbs, trainer rides), Garmin export import (HRV/sleep), post-ride rating; 2 forecast tomorrow's form from load sequence (GRU, incl. strength sessions) into Today; 3 which training blocks raised the form trend.
- Hardware test of the trainer (Elite Suito + Garmin HRM) per the checklist in `docs/WORKOUT_EXECUTION_PWA.md`; the user compares both recording modes.
- Prediction model validation: needs a versioned set of expert labels + backtest methodology (external data).
- AI providers other than Ollama — not tested live (no keys).
- Dependencies on hold: ESLint 10 (plugins incompatible), TypeScript 7 (`@typescript-eslint`), React 19.3 (bundle budget).
- Backend legacy without UI (list in `FEATURE_MAP.md`) — to decide: remove or wire up.
- i18n: AI text follows the AI language setting; rule-based backend text (Today recommendation, data-quality reasons, job/server errors) is still Polish only — would need an `Accept-Language`-aware backend.
- Some docs/comments in code may still be in Polish — translate to English when touching them.
- Remote push/CI only with the user's consent.
