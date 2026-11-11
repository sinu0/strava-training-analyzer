# UI redesign v2 — brief (DRAFT, iterating with the user)

Status: draft 2026-11-11, not approved. Replaces the way round 1–2 worked, not the direction
(`docs/plans/ui-redesign.md`, mockups `docs/design/redesign/*.webp`).

## Why round 1–2 fell short

- Agents worked screen by screen against a rule checklist ("no card mosaic", "tokens only"), not against the
  picture. Rules passed, screens still did not look like the mockups.
- The look lives in the screens, not in `@/ui`: 152 screen/component files compose old intermediate components,
  122 local `fontSize` overrides in `sx`, 23 files on legacy colours, 25 on `Alert`. Changing `@/ui` barely
  reaches the screens; restyling a screen meant patching local styles.
- The app starts in the light theme; the mockups are dark.
- "No stock photos" was read as "no atmosphere": the scenic backdrop, glow and mountain band of the mockups were
  dropped, and information density went down (ride detail lost the stream chart, zones, comparison).

## Principle

**The look lives only in `@/ui`. A screen is layout + data, nothing else.**
- Screens and feature components may use `@/ui` parts and layout primitives (`Box`/`Stack`/`Grid` with gap,
  columns, order). No `fontSize`, `fontWeight`, `color`, `border`, `background`, `boxShadow`, `borderRadius` in
  `sx` outside `src/ui` — enforced by ESLint (extends the existing design-system guard).
- If a screen needs a look that no part provides, the part is added to `@/ui` first (with a spec story), never
  styled locally.

## Definition of done

A screen is done when its Storybook story, shown next to its mockup (same viewport, dark theme), reads as the same
design: same layout and proportions, same component anatomy, same visual weight and density. Content and numbers
may differ. The user approves each reference side by side.

## Phases

### 0. Ground truth
- Mockups: the existing set in `docs/design/redesign/` (9 screens + `components-sheet.webp`) plus
  `v2/history.webp` (list pattern). No mass generation of new images — the remaining screens reuse the patterns.
  Illustrations (Today hero backdrop, empty / after-break) are generated in ChatGPT when their screen is built.
- Dark theme by default (matches `DECISIONS.md`); light derived later (decision 1).
- Recalibrate tokens against the mockups (sample the webp): canvas, panel surface + its gradient, borders,
  dividers, glow, text levels, accent gradient.

### 1. Design-system reference in Storybook (`Reference/Design system`) — the source of truth
One Storybook page (with sub-stories) that contains **everything** the screens are made of, each item looking
exactly like the mockups:
- **Colours:** every token with its role (canvas, surfaces, panel gradient, borders, dividers, text levels, accent
  and accent gradient, status colours, zone colours, chart series) as swatches with hex + name.
- **Typography:** every level (display italic H1–H3, H4, body, small, caption, eyebrow, hero numbers, units) with
  size / weight / line height.
- **Spacing, radii, borders, shadows/glow, icon sizes, motion.**
- **Every component in every state**, next to its crop from the mockup (compare mode: side by side / overlay):

| Part | Seen in | Notes |
|---|---|---|
| AppShell: `IconRail`, `TopBar` | all | rail width, active tile, top bar height, search pill |
| `PageHeader` + scenic backdrop / mountain band | today, analysis | title block over a soft landscape/band |
| `Panel` (the mockup "card") | all | surface gradient, 1 px border, radius, inner padding — one card style |
| `ReadinessGauge` | today | thick gradient arc, track, empty state |
| `HeroRecommendation` | today | eyebrow, display title, text, primary action, profile thumb |
| `CheckInPanel` (+`CheckInScale`) | today | compact grid of scales, quiet save |
| `StateBand` | today | stats with vertical dividers over a mountain-style band |
| `KeyNumbersBand` | activity, segments | big numbers with dividers in a framed band |
| `StreamChartPanel` | activity | chart + series toggle chips + legend + hover marker |
| `ZoneBars` | activity, player | zone label, %, bar, time |
| `ComparisonTable` / `SegmentTable` | activity, analysis | compact table rows, highlighted current |
| `StatusRow` (+ progress / value / chevron) | today, plan | recalibrated |
| Buttons, chips, tabs, icon buttons, search, select | sheet | recalibrated to the sheet |
| `PowerProfile` (thumb + large) | today, plan, player | zone colours |
| `CalendarMonth`, `WorkoutTile`, `ScenarioChart` | plan | |
| Player readouts, step card, dock | player | |

Built bottom-up: tokens → typography → primitives → composite parts. The user approves the reference page
before any screen is touched. Existing `@/ui` parts are rebuilt to match, not kept as they are.

### 2. Page templates (Storybook `Reference/<Screen>`)
One template per mockup, composed only from phase-1 parts with fixture data, with the same compare mode (overlay on the mockup). Approved side by side with the
mockup before any real screen changes. Screens without a mockup get the nearest template.

### 3. Wire real screens
Rewrite, not restyle: the page renders its template; a small adapter maps query hooks → template props. Old
intermediate components that the template replaces are deleted in the same change (no dead code, no mixed look).

## Process
- One reference screen end to end first (Today: components → template → real screen), reviewed with the user.
- Then parallel agents per template/screen, each with: its mockup + crops, the part specs, the rule "no local
  styling", and acceptance = side-by-side screenshot approved by the lead before merge.

## Decisions (user, 2026-11-11)
1. **Theme:** mockups and the design are dark only. The light theme stays in the app, derived from the dark design
   by the lead afterwards — no light mockups.
2. **Scenic backdrops:** illustrations generated in ChatGPT (prompts in the prompt pack), stored as assets.
3. **Fidelity:** same layout, proportions and feel as the mockup; content and numbers may differ (lead's call).
4. **Today:** fixed layout as in the mockup. Built from independent sections with stable ids so a later
   customisation (hide / reorder sections) can be added without a rewrite.
5. **Backend:** may be extended to load the data the mockups show (streams on the ride overview, ride
   comparison, CTL/ATL for both compared periods, …).
