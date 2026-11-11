# UI redesign — "one axis" direction (rounds 1–2, SUPERSEDED)

> Superseded 2026-11-12 by `docs/plans/ui-redesign-v2.md`. Kept for the direction and the mockup list below;
> its checklist reflects rounds 1–2, which left a mix of old and new.

Approved 2026-11-11: direction **Mix 1 + 2** (`docs/design/redesign/today-mix-1-2.webp`), applied to the whole app.
Mockups: Storybook `Design/Redesign proposals` (files + prompts in `docs/design/redesign/`). Mockups are the target
look, not pixel specs — numbers in them are illustrative.

## What changes (the look in one paragraph)

Narrow icon rail instead of the full sidebar (bottom tab bar on the phone). Pages read top-down along one axis:
a headline verdict (italic bold display type), the key number(s), then a divided list instead of a mosaic of equal
cards. Orange stays the only accent; zone colours only in power profiles. Elevation-profile "bands" carry trends.
Missing data is a calm state (dash, "Brak oceny", thin empty bar), never a warning block. No stock photos.

## Checklist

### 0. Before the UI
- [x] Data gap checked: Today without load/readiness and Scenario without a CTL/ATL start point are real — the user
      has a long break (last ride 2026-09-06). Empty states are the everyday case, not an edge case.
- [x] "Back after a break" state: when the last ride is weeks old, Today says so (e.g. „9 tygodni przerwy — zacznij
      spokojnie") instead of a row of "Brak oceny"; Scenario offers a start from zero / an estimated CTL.
- [x] Display font with a real italic (Manrope has none) — pick one free variable font (`@fontsource-variable/*`),
      decision row in `DECISIONS.md`.

### 1. Foundations (`theme.ts`, `@/ui`)
- [x] Tokens from `components-sheet.webp`: palette roles (accent, accent-soft, success, info, warning, critical,
      canvas/surface/surface+/border, text/text-muted), both themes (`today-light.webp`).
- [x] Type scale H1–Caption + display italic for screen titles and hero values.
- [x] New parts with stories: `IconRail`, `ReadinessGauge` (value / no score), `ProfileBand`, `StatusList` +
      `StatusRow`, `PowerProfileThumb` (zone colours), `CheckInScale`, `SegmentedTabs`, `EmptyValue`.
- [x] Restyle existing: buttons (primary / outline / icon), `StatusPill` → chips, `PageHeader` (eyebrow + display title).

### 2. Shell
- [x] Desktop: `Sidebar` → `IconRail` (labels as tooltips, active = orange tile); slimmer top bar.
- [x] Phone: `MobileBottomNav` in the new style (Dzisiaj, Plan, Analiza, Trasy, Profil).

### 3. Screens (each: empty + full data, phone, light theme, story + test)
- [x] Today — `today-mix-1-2.webp`, `today-full.webp`, `today-mobile.webp`, `today-light.webp`
- [x] Plan → Calendar — `plan-calendar.webp`
- [x] Plan → Library — `plan-library.webp`
- [x] Workout player (fullscreen, read from 1–2 m) — `workout-player.webp`
- [x] Plan → Load scenario — `plan-scenario.webp`
- [x] Ride detail — `activity-detail.webp`
- [x] Analysis → compare periods — `analysis-compare.webp`
- [x] Remaining screens follow the sheet (no mockup): segments, routes, weather, health, settings.

Status 2026-11-11: stages 0–3 merged into `feat/ui-redesign` (8 parallel branches). Known gaps vs the mockups (need
backend data or were left on purpose): Today keeps the editable widget grid below the hero and has no weather window;
Analysis compare lacks CTL/ATL A-vs-B, power-curve overlay and "Wnioski" (compare endpoint returns only counts/distance/
time/elevation); Plan lacks month/week/list toggle, favourites/filters, race picker; ride detail has no streams on
Overview (streams load lazily on the Analysis tab); workout dock unchanged; inner parts of weather, settings tabs,
route controls and segment detail keep the old styling.

### 4. Finish
- [x] Showcase stories rebuilt in the new look; axe passes on all stories; `npm run quality`.
- [ ] Side-by-side check: each screen's story next to its mockup.
- [ ] Update `docs/DESIGN_SYSTEM.md`, FEATURE_MAP, STATUS; delete this plan.
