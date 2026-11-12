# Current status

Auto-loaded every Claude session — keep ≤ 25 lines. History is in `git log`.

## Now

- UI redesign **v2** on `feat/ui-redesign-v2` (not on `master`) — plan `docs/plans/ui-redesign-v2.md`. Done: Phase 0, G1–G4, G5 built (real Today = `TodayPage` adapter → `buildTodayModel` → `TodayView`). **Waiting for the user's OK on the real Today** before G6 agents. Solo after G5: history list done (`HistoryView`). Next: ride detail, analysis compare, plan, player cockpit (plan G6 table). Open for the user: hero illustration (`TODAY_BACKDROP` placeholder; ChatGPT download needs consent), text face (Manrope kept for now). Review pages: G1 artifact `W29sseosogK3GKb2ZqZmV3`, G2–G5 `VzuwY8XdNrnFfCKHTQPg3t`. Legacy visual list: 108 files.
- Branch `feat/design-system-reference` (on `master`, not merged — awaiting the user's OK): Storybook 10 catalogue, 599 stories, all pass axe (a11y `todo` opt-outs fixed in the components and removed; rules in `docs/DESIGN_SYSTEM.md`). Audit plan: `docs/plans/audit-fixes.md`.
- Done: stage 1 (#6, #4, #8, #9, #20, 8.0), stage 2 (#2, #3, #15), stage 3 code (#7, #16, #17), stage 4 (#10, #11; key rotated), stage 5 (#5, #12, #13, #14 + history recalculated), stage 6 skipped, stage 7 (a, b, c). Next: user's Suito test; stage 8 (AI) needs the GPU visible.
- Gradle needs JDK 21 (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk`; the sdkman default 25 breaks the Kotlin DSL). `docker compose up` fails on `ollama` (no NVIDIA CDI) — start the other services by name.

## Recently finished (newest first)

- 2026-11-11 — legacy backend without UI removed (15 controllers, ~6k lines; branch `chore/remove-legacy-backend`); lean agent docs + graphify.
- 2026-09-27 — Form monitoring v2: sensor quality, session RPE + check-in, HR↔power model, fitness tab, training state, load forecast, 6-week blocks (`docs/FORM_MONITORING_SCIENCE.md`).
- 2026-09-26 — Day-form ML sidecar `ml/` (job `FORM_MODEL`, `/api/v2/form/*`, Analysis → Day form).

## Open

- Monitoring v2 data waits: meter-failure proposals (2023-08-27…09-16, 2025-04-23…06-01) to confirm; Strava metadata job resuming (API limit); Garmin export import needs a real export; block associations need ≥ 6 blocks; RPE states need ~30 ratings.
- Day form next: 1b more comparison points from streams, Garmin HRV/sleep, post-ride rating; show the forecast on Today (forecast and block effects exist only in Analysis → Fitness; blocks use HR-model power, not day form).
- Trainer hardware test (Elite Suito + Garmin HRM), checklist in `docs/WORKOUT_EXECUTION_PWA.md`.
- Prediction model validation: needs versioned expert labels + backtest methodology.
- AI providers other than Ollama untested live (no keys).
- i18n: rule-based backend text still Polish only — needs an `Accept-Language`-aware backend.
