# UI redesign — stage 1: display font, tokens, 8 new `@/ui` parts

Status: drafted 2026-11-11, awaiting the user's OK, nothing started in code. Branch `feat/ui-redesign`.
Parent plan: `docs/plans/ui-redesign.md` (direction "Mix 1 + 2"). This stage is additive — no existing screen
changes structure.

## Findings that shape the scope

- Current tokens already cover the sheet's roles: dark canvas/surfaces/text differ from the sheet by 1–3 hex steps
  (`#081018` vs `#0B1118` etc.). Only the "accent soft" role is missing.
- The type scale already hits the sheet's steps (48 / 32 / 24 / 18 / 16 / 14 / 12) via `h1 / h3 / h4 / h5 / body1 /
  body2 / caption`. `h1` and `h2` are unused today.
- Storybook loads no font (Manrope is imported only in `main.tsx`) — stories render in the system font, so
  comparison with the mockups is misleading today.
- `test:stories` runs axe in the dark theme only; nothing guards light-theme contrast.

## Open decisions (veto here)

1. [ ] **Font: Plus Jakarta Sans Variable, italic file only** (`@fontsource-variable/plus-jakarta-sans/wght-italic.css`,
   OFL, weights 200–800, Polish glyphs, ~53 kB latin + latin-ext). Manrope stays the text face. Reason: skeleton
   closest to Manrope, so the italic reads as Manrope's missing italic. Rejected: Red Hat Display (visibly different
   next to Manrope), Archivo (more "sporty", 35–100 kB per subset, foreign next to Manrope). Swapping later = 1 import
   + 1 token; shown in `Foundations/Tokens → Typography` before anything is built on it.
2. [ ] **Type scale: variant sizes unchanged.** Only `tokens.type.display` (face + italic + weight 800) applied on top
   of `h1`/`h2`/`h3`. Retuning `h3`–`h6` would shift 72 existing headings on screens rebuilt in stage 3 anyway.
3. [ ] **Palette: a delta, not a second palette.** Add `action.primarySoft` (both themes) and warm the light theme's
   neutrals per `today-light.webp` (canvas, surface+, track, icon bubble, top bar, border and shadow tint). Status
   colours stay: the sheet's `#3B82F6` / `#EF4444` as small text on surface+ are ~4.1–4.2:1, below AA.
4. [ ] **Additive stage.** Hand-made check-in scales (`MorningCheckInCard`, `FeedbackForm`) and `TabsNav` move to the
   new parts together with their screens (stage 3), not now.

## Checklist (TDD: red test first)

### A. Font and tokens
- [ ] `npm i @fontsource-variable/plus-jakarta-sans` (the only new dependency).
- [ ] New `frontend/src/theme/fonts.ts` — two imports (Manrope + Plus Jakarta italic), imported by `src/main.tsx`
      (replacing the Manrope import) and `.storybook/preview.tsx`.
- [ ] `frontend/src/theme/theme.ts` → `getThemeTokens`: text font-stack constant (today a literal in
      `typography.fontFamily`) used in both places; `type.display = { fontFamily, fontStyle: 'italic', fontWeight: 800,
      letterSpacing: tracking.tight }`; `action.primarySoft` for both themes; warm light neutrals (canvas/surfaces,
      `iconBubble`, `trackBg`, `topBar`, `cardShadow*`).
- [ ] `src/__tests__/theme.test.ts`: `type.display`, `primarySoft`, new light values (replace pinned `#F3F4FA`,
      `#F2F4FA`, `#E9EDF5`), new contrast test with MUI `getContrastRatio`: `text.secondary` and `action.primaryInk`
      ≥ 4.5 on `canvas` / `surfaceMuted` / `trackBg` in both themes. Fix pinned `rgb(233, 237, 245)` in
      `src/__tests__/TrainingVisualizations.test.tsx`.
- [ ] `src/storybook/Foundations.stories.tsx` → `TypographyScale`: "Display" block („Dzisiaj", „Ustaw dostępność",
      „78%", „Zażółć gęślą jaźń") and a sheet → variant table. `Palette` shows `primarySoft` by itself.
- [ ] `docs/agents/DECISIONS.md` (Technical): display font (what, where, why); "status colours keep AA-tuned values,
      not the sheet's hex".

### B. New parts — flat in `frontend/src/ui/`, exported from `ui/index.ts`, story `UI/<Name>`

| Part | Props (essence) | Built from / reuses |
|---|---|---|
| `IconRail` | `groups: {key,label,to,icon}[][]`, `ariaLabel`, `header?`, `footer?` | `NavLink` (`active` + `aria-current`; router precedent in `ui/Page.tsx`), `Tooltip`, `ButtonBase` 44 px |
| `ReadinessGauge` | `value: number \| null`, `label`, `emptyLabel`, `children?` (pill), `size?` | hand-drawn 270° SVG arc (`pathLength=100` + `strokeDasharray`), `trackBg` track, gradient `chart.primary → action.primarySoft`, number in `type.display`; centre is plain text |
| `ProfileBand` | `values`, `height?`, `markerIndex?`, `ariaLabel?` (decorative without it) | path math extracted from `Sparkline` to `ui/sparkPath.ts` (Sparkline uses the helper, guarded by its test); gradient fill; < 2 points = thin flat line; marker as HTML element (stretched `viewBox` flattens an SVG circle) |
| `StatusList` + `StatusRow` | list: `children`, `ariaLabel?`; row: `icon?`, `label`, `description?`, `children?` (value), `to?` | `ul/li` with `surfaceBorder` divider; `to` → `ButtonBase component={RouterLink}` + arrow; value slot takes `EmptyValue`, `ProgressTrack`, `StatusPill` |
| `PowerProfileThumb` | `segments: {durationSec, level, zone}[]`, `height?`, `ariaLabel` | SVG rects; colour from `useTokens().chart.zone[zone]` (theme-aware); `WorkoutStep` → segments mapping stays in `components/training` |
| `CheckInScale` | `label`, `value: number \| null`, `onChange`, `max? = 5` | same `radiogroup`/`radio` pattern and `aria-label`s as `MorningCheckInCard` and `FeedbackForm` — later swap without changing their tests |
| `SegmentedTabs` | `items: {value,label,icon?}[]`, `value`, `onChange`, `ariaLabel` | scrollable MUI `Tabs`; theme already gives orange text + 3 px indicator; only the container outline is new |
| `EmptyValue` | `label`, `showLabel?` | `aria-hidden` dash + visually hidden label (`visuallyHidden` from `@mui/utils`) or label as calm text |

- [ ] `IconRail`  - [ ] `ReadinessGauge`  - [ ] `ProfileBand` (+ `sparkPath.ts`)  - [ ] `StatusList` + `StatusRow`
- [ ] `PowerProfileThumb`  - [ ] `CheckInScale`  - [ ] `SegmentedTabs`  - [ ] `EmptyValue`

Per part:
- **Test** in `src/ui/__tests__/ui.test.tsx` (`describe.each(['light','dark'])`), one per behaviour: gauge shows
  „78%" / the empty label; band draws a `^M` path and survives 1 point; list has N `listitem`, a row with `to` is a
  link; thumb has as many `rect`s as segments; clicking „Sen 4" calls `onChange(4)` and sets `aria-checked`; clicking a
  tab calls `onChange(value)`; dash is `aria-hidden`, label in DOM; in `MemoryRouter` at `/analytics` only „Analiza"
  has `aria-current="page"`. New parts also join the "without app tokens" test.
- **Story** `<Name>.stories.tsx` alongside: Playground + variants + states (empty / `null`), usage rules in JSDoc
  above `meta`, `mobile1` variant where layout changes. Story text in Polish as in the mockups.
- Text only via props (no `messages.ts` in `ui/`), colours only from tokens, no `Card`/`Paper`.

### C. Knowledge
- [ ] `docs/DESIGN_SYSTEM.md`: new parts in "Parts", row "fonts → `src/theme/fonts.ts`", sheet role → token and sheet
      step → variant tables, a sentence on the ongoing redesign.
- [ ] `docs/plans/ui-redesign.md`: tick font, tokens, scale and new parts; "Restyle existing" stays open.
- [ ] `docs/agents/STATUS.md ## Now`: branch, done, next step.
- [ ] `graphify update .` after edits.

## Verification

```bash
cd frontend
npx tsc --noEmit && npm run test -- src/ui src/__tests__ && npm run lint
npm run test:stories        # every story renders and passes axe (now with real fonts)
npm run quality             # lint + typecheck + tests + build + budget (as CI)
```
- By eye: `npm run storybook`, screenshots of new stories in dark, light and `mobile1` next to
  `components-sheet.webp` / `today-light.webp` / `today-mobile.webp`.
- Finally `docker compose up -d --build` for services other than `ollama` (no NVIDIA CDI).
- Local commits on `feat/ui-redesign`: `feat(theme): display italic font and redesign tokens`,
  `feat(ui): redesign parts with stories`. No push, no merge.

## Out of scope

- Rest of stage 1: restyled buttons, `StatusPill` → chips, `PageHeader` (next step).
- `Sidebar` → `IconRail` swap and new `MobileBottomNav` (stage 2); "back after a break" state (with the Today screen).

## Noticed, not touched

- The app starts in the light theme (`ThemeModeContext.tsx`, `theme.ts`, pinned in `theme.test.ts`), while
  `DECISIONS.md` says "dark theme by default".

## Risks

- Loading fonts in Storybook may change wrapping in some of the 599 stories and expose axe errors masked by the
  system font — surfaces in `test:stories`, fix immediately.
- Exact warm light hex values get tuned against the contrast test; unknown whether Plus Jakarta Sans has tabular
  figures (`tnum`) — if not, the italic „78%" uses proportional digits.
