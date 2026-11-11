# Redesign v2 — ChatGPT prompt pack

Reference mockups for `docs/plans/ui-redesign-v2-brief.md` phase 0a. The lead runs them in ChatGPT through the
browser (continuing the chat that produced `today-mix-1-2.webp`); the user reviews. Output files go to
`docs/design/redesign/v2/`.

## How to run

1. Continue the ChatGPT chat in which `today-mix-1-2.webp` was made (it carries the style); otherwise new chat + message 0.
2. Every screen prompt: attach `today-mix-1-2.webp` + `components-sheet.webp` (style anchors) and, where marked
   `[screenshot]`, the current screen (content reference only, not style).
3. One screen per message. If an image drifts from the style, send the correction prompt (bottom).
4. Save each result as `v2/<file>.webp`; log extra follow-ups in the table at the end.

---

## 0. Style lock (first message, once per chat)

> You are a senior product designer. We are designing the complete screen set of "Training Lab", a cycling
> training analysis app. The two attached images are the **binding visual system**: the "Dzisiaj" (Today) screen
> and the component sheet. Every screen I ask for next must look like it comes from the same product, the same
> day and the same designer:
> - same dark theme and colours (navy-graphite background, a single orange accent, power-zone colours only inside
>   power profiles), same typography (sans-serif; titles and hero numbers in bold italic), same panels (one panel
>   style: subtle gradient, hairline border, same radius), same buttons, chips, tabs and list rows as the sheet;
> - same skeleton: narrow icon rail on the left, slim top bar with search, content read top-down along one axis:
>   header with a verdict → the key numbers → details in divided lists and panels;
> - desktop 16:10 (1586×992), **all UI text in Polish**, realistic data (given below), no lorem ipsum;
> - avoid: a mosaic of identical tiles, an icon next to every number, stock photos, random colours.
>
> Don't generate anything yet — just confirm you have locked this system. Athlete data used on every screen:
> FTP 280 W, weight 75.4 kg (3.7 W/kg), LTHR 168, HRmax 188, CTL 73, ATL 82, TSB −9, 188 activities, last ride
> "Poranna jazda" 34.4 km, 480 m, 1:37, around Kraków, November 2026.

## 1. Screens (desktop, 16:10)

Each prompt = purpose + required content (what the real app shows, so the mockup can be built) + freedom in
arrangement. Prefix every screen prompt with: "Same system as the two reference images. Screen:".

**history.webp** — "Historia treningów": the rider browses rides and finds one fast. Content: filters (sport,
date range), view switch list / calendar / map, activity count (188), ride list — each: name (italic), date and
time, distance, time, avg power, heart rate, elevation, ride score, training type (e.g. TEMPO), segments and
records, a small route trace; pagination. Show the list view. [screenshot]

**profile.webp** — "Profil": identity (initials, name, Strava connected), editable thresholds (FTP, weight, W/kg,
LTHR, HRmax), CTL and weekly streak, last-4-weeks summary, full-year activity calendar, weekly volumes
(distance / time / elevation), power-curve trend, personal records, badges, ride photo gallery (may be empty).
[screenshot]

**settings.webp** — "Ustawienia" with section navigation on the left: Ogólne, Zawodnik, Integracje,
Synchronizacja, AI, Pogoda, Sprzęt, Czujniki, Konserwacja danych. Show "Integracje i synchronizacja": Strava
connection (status, last sync, API limit), Garmin, automatic sync, manual import. Settings are calm rows with a
value and a quiet action; one primary button on the screen. [screenshot]

**settings-sensors.webp** — same settings page, section "Czujniki": trust in the power meter and HR strap,
detected power-meter failure periods awaiting confirmation (e.g. 27.08–16.09.2023), climb calibration (chart),
manual override for a single ride.

**health.webp** — "Zdrowie i regeneracja": today's recovery verdict with a score (e.g. 78 — dobra regeneracja),
indicators with trends: HRV (66 ms), resting HR (47), sleep (score and duration), Body Battery, stress; 30-day
charts (heart / sleep / energy); manual entry of today's measurements as a discreet section. [screenshot]

**weather.webp** — "Studio pogody", deciding when to ride: today's decision ("Najlepsze okno 10:00–12:00"),
conditions now (temperature, wind, rain, score 0–100), hourly forecast, the week with each day's best window, a
map with the point and saved locations, scoring settings as a collapsed section. The hero may use a backdrop
from the illustration series (section 4). [screenshot]

**routes.webp** — "Trasy", ride planning: large map with a drawn route (waypoints), elevation profile, side panel:
name, preferences (surface, traffic, profile), generator of 3 variants from ride history (distance, similarity),
weather along the route, saved routes (distance, elevation, time, TSS), heatmap of ridden roads as a map layer.
One primary button: "Generuj warianty". [screenshot]

**segments.webp** — "Segmenty", catalogue of climbs and sections from your rides: search, sort, favourites filter,
climbs >3% filter; list: name, place, attempts, length, gradient, best time, favourite star.

**segment-detail.webp** — single segment "Podjazd Przegorzały": numbers (1.42 km, best 4:22, 38 attempts, 6.1%,
87 m), map, time progress over attempts, comparison of 2–3 chosen attempts (profile, time gap along the segment,
power / HR / speed / cadence), history of own attempts with a pick-to-compare control.

**weight.webp** — "Waga": current weight (75.4 kg) with last measurement and change, goal (74.0 kg by 1.03.2027)
with progress and pace, energy needs (TDEE, deficit, recommended intake, training kcal), model confidence, weight
history chart, measurement list, actions: add measurement, change goal.

**scheduled-workout.webp** — planned workout "Próg 2×10 min" before starting: 45 min, TSS 52, FTP at planning,
power profile in zone colours, step list (warm-up, intervals, recoveries, cool-down with W and % FTP), start on
this device (primary button), download FIT / ZWO, send to Garmin (unavailable).

**plan-goal.webp** — Plan, tab "Cel i dostępność": season goal (e.g. race 2027-02-26, goal type), available days and
hours per week, preferred environment (indoor / road), constraints (rest days, max session length). Plan tabs as in
the calendar mockup.

**plan-review.webp** — Plan, tab "Przegląd tygodnia": week verdict, plan vs done (TSS, time, sessions), session
compliance, takeaways and suggestions for next week.

**analysis-load.webp** — Analysis, tab "Obciążenie i regeneracja": CTL / ATL / TSB chart (6 months) with current
values, weekly TSS, training-block health, a warning only for real risk.

**analysis-power.webp** — Analysis, tab "Moc": power curve (best values 5 s – 60 min) comparing two periods, key
powers (5 s, 1 min, 5 min, 20 min), weekly MMP trend, power-data quality (verified / estimated).

**analysis-fitness.webp** — Analysis, tab "Sprawność" (HR-at-power model): training state (adaptation / overreaching
/ stable) with the reason, HR at power vs reference, cardiac cost, 2-week load forecast, 6-week blocks and their
effects.

**analysis-form.webp** — Analysis, tab "Forma dnia" (model trained on your segments): latest day form (e.g. +4.3%
vs norm), form history (daily bars), best and worst rides, model quality.

**more.webp** — "Więcej": links to Weather, Profile, Health, Weight, Data, Settings, plus choosing the four phone
bottom-bar shortcuts.

**data.webp** — "Dane i zadania": data quality (1271/1284 scored, measured vs estimated power), import and
recalculation jobs with progress, form model (version, date, validation), one primary action.

## 2. States and phone

**today-break.webp** — "The same Today screen, but the rider has not ridden for 9 weeks: no readiness score, no load.
The screen calmly says »9 tygodni przerwy — zacznij spokojnie« and offers a gentle comeback, not a row of empty fields."

**phone-activity.webp / phone-player.webp / phone-plan.webp** — "The same screen on a phone (390×844), bottom bar:
Dzisiaj, Plan, Analiza, Trasy, Profil." (attach the desktop mockup)

## 3. Component close-ups (one image each, large, on the app background, no app frame)

> Same system as the reference images. Show a large close-up, on the plain app background, of the component:
> **{name}** — all its states side by side, exactly in the style of the component sheet. Nothing else.

`{name}`: panel with a section header · readiness gauge (78%, no score) · key-numbers band with dividers ·
stream chart panel (power / HR / elevation toggles, hover marker) · power-zone bars · list rows (with value, with
progress, with pill, with link) · ride comparison table · calendar day cell (planned / done / rest) · workout tile
with power profile · player readouts (power, HR, cadence, step time) · top bar + icon rail (default, hover, active).

## 4. Illustrations (backdrops, no UI)

Shared style: "Illustration in the style of the Today screen backdrop: dark navy and graphite, warm orange dawn or
dusk light, matte, slightly painterly, low contrast, the left part darker and calm (text goes there), no text, no
logos, no people in the foreground, 21:9."

- `illu-today.webp` — a road winding through mountains at dawn (as in the Today mockup).
- `illu-weather.webp` — a valley with clouds and a break of sunlight.
- `illu-routes.webp` — aerial view of roads and hills, a map-like landscape.
- `illu-break.webp` — a quiet road after rain, empty horizon ("back after a break").
- `illu-empty.webp` (1:1, small) — a bike leaning on a railing, minimal (empty states).

## Correction prompt (when an image drifts)

> This drifts from the system in the first two images: {what exactly — e.g. different panels / colours / tile
> mosaic / icon rail}. Redo the same screen strictly in the same style as "Dzisiaj" and the component sheet.

## Log

| File | Extra follow-ups | Approved |
|---|---|---|
