# Decisions — binding product and code rules

Every item is binding until the user changes it. A new decision = a new item (1–2 lines + "why").

## Product

- **Decision-first**: the `Today` screen answers "what should I do today?"; history, analysis and planning come second. Navigation: Today · History · Analysis · Plan · More.
- **Local-only, single-user**: ports bound to `127.0.0.1` only; LAN only via the HTTPS variant + password. No account system.
- **UI**: dark theme by default (light exists too), mobile-first, UI in Polish (default) and English via the in-house `src/i18n` engine (no i18n library). Core catalog `locales/pl.ts` (entry chunk) + `en.ts` (lazy) only for shell/common text; feature text lives in colocated `messages.ts` via `defineMessages` so both languages ship with the lazy page chunk and the entry bundle budget holds. Polish is the key source, English is type-checked against it. Language stored in `localStorage`, toggle in TopBar and Settings. Backend-generated text (recommendations, AI, server errors) stays Polish. Code, docs and commits in English.
- **AI language**: prompts stay in English; the preferred language (`ai_settings`, default Polish, chosen in Settings) only appends a language + style directive (`AiLanguage.promptDirective()`) to the system prompt. Deterministic text injected into AI results (e.g. the rest-day guardrail) must exist in both languages. Already stored notes/predictions are not re-translated.
- **AI coaching style**: the default persona (`BALANCED_ADVISOR` / `CONSERVATIVE_SCIENTIST` / `AGGRESSIVE_COACH`) is a user setting in `ai_settings`; `PromptEngine` still accepts a per-request override, but no endpoint exposes it since `/api/v2/ai/*` was removed.
- **Settings screen**: one page `/settings` with tabs addressed by `?tab=`; each tab is its own component that owns its queries. New settings go into the matching tab (or a new tab in `settingsTabs.tsx`), never as another accordion/section on a flat page.
- **ML day-form model is a metric, not AI**: the trained model (`ml/` sidecar, behind `ML_ENABLED`) is a deterministic, versioned calculator — each run stores model version, training fingerprint and validation metrics. Training is walk-forward (month M scored only by a model fit on data before M, segment priors only from earlier rides), so no future leakage. A target is used only if its best model beats the naive baseline (segment median) by ≥2%; otherwise scores stay `UNKNOWN`. No training-load features in the form model — load explains form later (stage 2), it must not be baked into the residual. App works fully without the sidecar.
- **Sensor trust decides model input**: power/HR trust = user override > stream anomalies > confirmed/proposed reliability periods > climb calibration (Martin 1998). Trusted counts 1, suspect 0.5, untrusted 0. Detected meter-failure periods are only proposals until the user confirms them. Only moving samples are analysed; the HR kernel restarts only after real stops.
- **Session RPE is required** for every activity imported since the feature was first used (`feedback_settings.required_from`); the dialog cannot be dismissed, ratings stay editable. sRPE = RPE × minutes (Foster 2001) is the load for strength sessions.
- **Day-form ride index averages speed and power residuals** — chosen by the validation harness on real data (persistence 0.16 vs 0.06, split-half 0.92 vs 0.88 against power-first). Physiological efficiency from power belongs to the HR model.
- **HR model (de Leeuw 2022)**: tau and curve chosen on within-ride variation; between-ride HR offset is the cardiac-cost signal. Windows with within-ride CV R² < 0.3 give no markers or cardiac cost. Long-term fitness is shown against a fixed reference (first 60 days of the first trusted power period), never a moving norm.
- **Training state is deterministic** (EWMA + Hopkins SWC, two consecutive sessions): lower HR at power + harder perception = overreaching suspected; lower HR + normal perception = adaptation; without RPE it stays "unconfirmed". Elevated morning resting HR (Buchheit 2014) counts on the strain side like a harder RPE.
- **Forecasts are published only when they beat both baselines** (recent EWMA and overall mean) by ≥ 5% MAE, walk-forward. No ACWR.
- **AI never computes metrics or confidence** — it only explains verified results. Every AI feature sits behind the master flag and a provider flag; the app works fully without AI.

## Data and metrics

- **No measurement = `null` / `UNKNOWN`, never `0`**. Activity quality: `UNKNOWN | PARTIAL | AVAILABLE`. Incomplete data → no precise TSS.
- **FTP over time — known limitation**: activity metrics (TSS, IF, zones) use the *current* profile FTP/LTHR for every ride; `ftp_history` is empty and the user has no dated past values (decided 2026-11-11, audit stage 6 skipped). Do not estimate history from power curves (≈175 W vs 230 W, TSS +70 %). Daily/ML series must still not leak future data.
- **Power provenance**: `measured` / `estimated` / `unknown` only from Strava's explicit `deviceWatts` flag — no guessing.
- **Dates**: one configurable "athlete day", timezone `Europe/Warsaw`, local dates without UTC conversion, half-open ranges `[from, to)`.
- **A metric result** stores the calculator version, input fingerprint, `computedAt`, `asOf`. A new metric = a new calculator in the pipeline, not calculations in a controller/DTO.
- **Import and recalculation are persistent jobs** with stage, attempt, error; one active job per type; resumable.
- **No defaults posing as data**: missing FTP / HR anchor / power meter → the derived value is `null` (no 200 W, 185 bpm, TSS 30, IF 0.70). Strava-estimated power (`deviceWatts=false`) is never a measurement.
- **Time, not samples**: stream windows and zone times run on elapsed seconds (`PowerTimeline`: hold ≤ 10 s, longer gap = stop); devices record every 1–3 s and auto-pause drops samples.
- **Zones**: power % FTP (Coggan 7), HR % LTHR (Coggan 5) or, without LTHR, % HRmax — never relative to the ride's own maximum.
- **Route heatmap = map matching, not trace bundling** (decided 2026-11-12): full-resolution GPS snapped to OSM by a self-hosted Valhalla (HMM, Newson–Krumm); never Strava's `summary_polyline`, never a public matching API (traces reveal home). An edge is kept only if all its vertices are ≤ 25 m from the GPS; everything else is drawn raw — no holes by construction. Tiles are a blurred density map, not lines: road, sidewalk and cycleway glow as one band (segment-level merging of parallel lines was tried and dropped — it broke junctions). Virtual rides never on the map. OSM regions: Poland + Geofabrik leaf regions where the user rode (`scripts/valhalla-regions.mjs`).
- **Route planner = local Valhalla** (decided 2026-11-12): routes and the elevation profile are computed by the self-hosted Valhalla (profile `maps`, with SRTM elevation); route points never leave the machine by default. The public BRouter is only an opt-in fallback (`ROUTING_ENGINES=valhalla,brouter`); public OSRM was removed (its demo routes cars only) and so was open-elevation. Backend notices are codes, the text lives in frontend i18n. "Popular" roads = the user's own heatmap + OSM cycle routes (no public popularity API exists; Strava/Komoot/Garmin data are closed): both are preferences scored among Valhalla's alternates. The planner's cycle-route overlay comes from waymarkedtrails.org tiles — like the base map it sees only the visible map area, never route points.
- **Execution evaluation** (`workout-compliance-v3`): rebuilds the timeline from the persistent event log; an inconsistent log or missing power → `UNKNOWN`.

## Technical

- **Flyway forward-only**: never edit existing migrations; add `V<n+1>__description.sql`.
- **API contract** is generated from OpenAPI into `frontend/src/api/generated/schema.ts`; DTO change ⇒ regenerate (CI: `api:check`).
- **Hexagonal** enforced by ArchUnit — `domain` without Spring/JPA.
- **Design system `@/ui`** is the only source of look; tokens in `theme.ts`; ESLint blocks color literals and `Card`/`Paper` outside `src/ui`.
- **Display font**: screen titles and hero values use Plus Jakarta Sans Variable italic (`tokens.type.display`, only the italic file is loaded, `frontend/src/theme/fonts.ts`); Manrope stays the text face. Chosen because its skeleton is closest to Manrope, which has no italic.
- **Dark is the default mode**; dark tokens are the component sheet's hex (canvas, surfaces, border, text, accent). Light is derived later, without mockups (UI redesign v2, 2026-11-12).
- **Status colours have two tiers** (replaces "status colours stay AA-tuned"): `tokens.tone.<status>.fill` = the sheet hex (bars, dots, chip borders, icons, chart fills); `.ink` = text, lighter where the hex fails AA (`palette.<status>.main` = ink). `theme.test.ts` checks every ink ≥ 4.5:1 on canvas, surface and surface+.
- **Type weights map one step up**: Manrope renders a step lighter than the sheet's face, so sheet 400/600/700 are 500/700/800 (`tokens.type.weight`); sizes follow the sheet table exactly (H1 48 … Caption 12).
- **Sheet vs mockup** (UI redesign v2, 2026-11-12): the component sheets win for parts, the screen mockups for layout. Resolved conflicts: Today readiness uses the sheet's arc `ReadinessGauge` (not the mockup's segmented one); the app shell uses the flat `AppTopBar` from the screen mockups (`framed` stays for the sheet); `ZoneBars` length is the zone's share of the whole ride (one scale), not the sheet's relative lengths.
- **Text face stays Manrope for now** (user, 2026-11-12) although it runs 15–20 % wider than the sheet's face (wraps in tables, calendar captions); a narrower face needs a new `@fontsource` package and the user's decision.
- **Screens are view + adapter**: `XView` takes props only, a pure mapper (`buildTodayModel`, `toHistoryRows`) turns hook data into them and has unit tests, the page only wires hooks; `Reference/Screens/*` renders the view in the real shell over its mockup.
- **Look only in `@/ui`** (ESLint visual guard): outside `src/ui` and `src/storybook`, `sx`/`style` may not set colour, typography, background, border or shadow — no exceptions (the legacy list reached zero in phase 2 and was deleted).
- **Bundle budget**: `npm run budget` (total initial JS ~210 kB gzip). Startup files import concrete `@/ui/...` modules, not the barrel.
- **Dependencies on hold**: React 19.3 (bundle budget), ESLint 10 (plugins incompatible), TypeScript 7 (`@typescript-eslint`).
- **Storybook 10 is the component catalogue** (decided 2026-11-11, replaces the in-app `/design-system`): stories next to each component, rendered in the app's real providers; every story is a browser test with axe (`test:stories`). Dev-only — nothing of it ships to users.
- **Trainer cockpit** is built only from `@/ui`, layout inspired by a TrainingPeaks Virtual HUD — controls and numbers only, no video or avatars.
- **Polish comments/docs in code**: translate to English when touching the file.
- **No long transactions over activities**: a `@Transactional` method that loads `Activity` rows makes Hibernate flush them (streams included) before every query; bulk rebuilds (`DailyMetricsService.recalculateAll`) use short per-call transactions.
- **Trainer/BLE**: Web Bluetooth (FTMS + HR), needs a secure origin (localhost or HTTPS on the LAN); ride recordings export as FIT.
- **HTTP security**: `SecurityConfig` = `permitAll`; cross-site writes (`Sec-Fetch-Site: cross-site`) are rejected by `frontend/nginx.conf`; a new endpoint that needs protection ⇒ change the rules explicitly.
