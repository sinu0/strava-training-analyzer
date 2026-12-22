# Indoor training — plan

Approved by the user 2026-12-20 (plan by Fable; full assessment below). Branch `feat/indoor-training`.

## User answers (2026-12-20)

- Screen in front of the trainer: **Android tablet/phone over LAN** (needs LAN HTTPS for Web Bluetooth; no Document PiP on Android → streaming apps via Android split screen next to a compact cockpit).
- Recording: **Edge 530 keeps recording** and uploads to Strava; the app controls the trainer and matches the ride after import. In-app recording stays off by default; F2 (Strava upload) is dropped.
- Media: YouTube, local video files, Netflix and other services (split screen / later floating HUD on desktop), pages/articles/PDF (reader mode later).
- Order: F0 + F1 first. No Flyway migration in this work (V74 is reserved for AI phase 4) — the free-ride template needs another way.

## Checklist

- [x] F0.1 Clock follows the pedals: start paused, auto-resume/auto-pause on power, manual pause stays manual, setting to switch off
- [ ] Check on the Suito that power at standstill stays below `PEDALLING_MIN_WATTS` (10 W, `pedalClock.ts`), else raise it
- [x] F0.3 "Zakończ" completes when the step is open-ended or ≥ 90 % done
- [x] F0.4 Free ride ("Jazda swobodna") without a migration — Plan → Library button, plan entry with one open step, no template
- [x] F0.5 Drive the 1 Hz tick and the clock reconcile from trainer notifications (timer stays as fallback)
- [ ] Measure on hardware: cockpit hidden 7 min, then count FIT samples and time a step change (checklist in `docs/WORKOUT_EXECUTION_PWA.md`)
- [x] F0.6 Audible 3-2-1 cues with volume setting and a visual flash
- [x] F0.7 Extend the hardware checklist (Android over LAN HTTPS, Chromium flags, readability from the saddle)
- [x] HTTPS for the Android device: the home-server deploy (https://strava.mariuszpacek.pl, Traefik + Let's Encrypt) gives Web Bluetooth a secure origin
- [x] F1 Media mode: YouTube / local file / page next to a compact band; pause with the ride; Android portrait + split screen
- [x] Replace the cockpit line in DECISIONS.md (media next to the cockpit, never over it)
- [ ] User's first rides: smoke test, then the hardware checklist
- [x] F4 ramp test → FTP suggestion (no migration: frontend steps, plan entry without a template)
- [x] F3 heart-rate target mode (`devices/hrController.ts`, control mode `hr`; tuned on a simulated heart only)
- [ ] Tune the heart-rate controller after a 20-minute ride on the Suito
- [x] Reader mode for pages (backend `reader` feature package, media mode opens pages as text first)
- [x] F5 ZWO import: Plan → Library button, `POST /api/v2/workouts/templates/import`, `ZwoDecoder`; IF/TSS/category computed from steps
- [ ] Try a real Zwift/TrainerRoad `.zwo` file through the import
- [x] Add a manual link (endpoint + UI) for a run left AMBIGUOUS or unlinked (`WorkoutActivityMatchingService.candidates` exists, unused)
- [x] Recompute compliance of a linked run left UNKNOWN when its ride is imported again with streams (an algorithm version bump still needs a backfill)
- [x] Skip trainer rides (not only VirtualRide) in heatmap and route matching
- [x] Heart-rate mode rides are scored against power targets: send the control mode with `/complete` and store compliance UNKNOWN (or an HR score) for HR runs
- [x] A second device on the same execution can complete it early from its own timer: re-GET before an automatic complete (`useWorkoutExecution.ts` ~110)
- [x] Send player actions one at a time (a slow PAUSE then RESUME → 409 → dropped; `useWorkoutExecution.ts` ~164)
- [x] Manual ride link for a plan done without the player (FIT export on the head unit): `finishedFor` needs a run today
- [x] F6 floating HUD: `cockpit/media/floatingHud.ts`
- [x] F7 own route in slope mode (simulator only; not tried on the Suito yet; positions in the FIT file left out)

---


Planning only: nothing in the repository, git, settings or the running stack was changed.
Based on reading the code on `chore/agent-workflow-tokens` (2026-12-20), read-only queries against the running stack, and a few web checks (sources at the end).

## 0. Summary

- The trainer cockpit is well built but has **never met real hardware**, and code reading shows five things that will spoil the first rides (section 1.2). Fixing them is a half-session job and comes before any new feature.
- **Media recommendation: a "media mode" inside the cockpit page** — the user's content (YouTube link or playlist, local video file, embeddable page) fills the screen and the cockpit shrinks to a band of numbers **beside it, never over it**. It is the only option that works on desktop and Android, keeps the page visible (so Bluetooth control, timers and the screen lock keep working), and respects YouTube's embed rules. A floating always-on-top HUD (Document Picture-in-Picture) is a second, optional step for content that cannot be embedded (Netflix and similar).
- **Beyond media**, the features worth building, in order of value: the ride saving itself to Strava and History, a heart-rate-target mode (the trainer holds Z2 by pulse — ideal for film rides and after a 3.5-month break), a ramp test for a fresh FTP, workout import (ZWO), then "ride your own route" in slope mode.
- Finding that changes the picture: this is **not a first indoor season**. The database holds 29 TrainerRoad rides (2025-09 … 2026-05, ~61 min each), 38 trainer rides recorded on the Edge 530 and 14 Zwift rides — 17 to 24 h indoors in each of 2023, 2025 and 2026. The bar is therefore "as comfortable as TrainerRoad on the basics", including its minimised mode over a video.

## 1. Current indoor experience

### 1.1 What works (from code)

| Area | State |
|---|---|
| Flow | Today hero "start on trainer" (when a workout is planned today), Plan calendar day dialog, Plan library "run on trainer" (creates a plan entry for today) → `/training/workouts/:id` (start/resume, FIT/ZWO download) → `/workout/:executionId` (cockpit, outside the app shell, full screen). One active execution at a time. |
| Runner | Offline-first: state rebuilt from timestamps (`workoutRunner.ts`), snapshot in IndexedDB + localStorage, idempotent event queue, single-player lock, service worker never updates mid-workout. |
| Devices | Web Bluetooth: FTMS trainer (ERG, resistance, free) with Cycling Power fallback, HR strap; serialised control-point commands, reconnect with backoff 1→30 s and ERG target restore; pause/finish release resistance. `?devices=sim` deterministic simulator, `FakeBleTransport` for unit tests. |
| Cockpit | `CockpitView` (props only) with three layouts: desktop two-column, phone portrait, phone landscape; live power 3 s / cadence / HR, step countdown, plan list, profile with ridden trace, intensity ±5 %, keyboard shortcuts, Screen Wake Lock with re-acquire on return. |
| Recording | Optional 1 Hz samples → IndexedDB chunks → `POST …/samples` → FIT via the Garmin SDK (records, one lap per step, indoor cycling). |
| After the ride | `WorkoutActivityMatchingService` links an execution to the Strava activity (±45 min, duration ±40 %, or an explicit execution-id marker in name/description) and computes compliance. |
| Tests | Unit tests for protocol, session, ERG, runner, recorder; e2e `e2e/tests/trainer-cockpit.spec.ts` (simulated Suito: ERG, pause, skip, link drop, recording, mobile layout). |

### 1.2 Gaps and risks found

Ordered by how soon they bite. "File" = where the behaviour lives.

| # | Finding | File | Effect on a ride |
|---|---|---|---|
| G1 | The clock starts the moment "Start" is pressed (`WorkoutRunner.start` → `RUNNING`), but devices can only be paired inside the cockpit afterwards. | `backend/.../domain/workout/WorkoutRunner.java:24`, `ScheduledWorkoutPage.tsx` | Warm-up runs while the rider clicks through two Bluetooth choosers. |
| G2 | No auto-pause. Stop pedalling, or lose the Bluetooth link, and the workout clock keeps running. | `useWorkoutExecution.ts`, `trainerSession.ts` | Intervals are lost during a towel/bottle/film break. |
| G3 | In-app recording is **off by default and per execution** (`readFlag` → `false`). | `recording/useRideRecording.ts:16` | A first ride without flipping the switch in the Devices sheet leaves no file at all. |
| G4 | A recorded ride never reaches History by itself: the result is a FIT download; Strava scope is read-only (`read,activity:read_all,profile:read_all`). The app sees the ride only after a manual upload to Strava (or a Garmin recording in parallel) and the next sync. | `StravaConfigProvider.java:53`, `RideRecordingService.java` | Manual file shuffling after every ride; compliance stays "pending". |
| G5 | Timers drive everything: 250 ms reconcile and 1 s tick are `setInterval` on the main thread. Chrome throttles timers of a hidden page to 1/s, and after 5 min hidden and silent to **1/min**. No exemption for Web Bluetooth is documented. | `useWorkoutExecution.ts:111`, `devices/useTrainerSession.ts:89` | Watching YouTube in another tab of the same window: after 5 min ERG step changes arrive up to 60 s late and the recording gets one sample a minute. The existing checklist tests only 2–3 min. |
| G6 | Auto-reconnect of remembered devices uses `bluetooth.getDevices()`, which Chromium gates behind `#enable-experimental-web-platform-features` (MDN compatibility data). Without it `reconnectKnown` returns nothing. | `devices/ble/WebBluetoothTransport.ts:36`, `deviceSource.ts` | Both devices are paired through the chooser on every ride and after every reload — with the clock running (G1). |
| G7 | The "Zakończ" button always aborts: backend marks the plan `SKIPPED`, even at 95 % done. An open-ended ride can only be "completed" by skipping its last step. | `WorkoutPlayerPage.tsx` (`onAbort`), `WorkoutExecutionService.java:136` | Finished-early rides and free rides show as skipped. |
| G8 | The step-end cue is one 120 ms beep at gain 0.05 with a new `AudioContext` each time. | `useWorkoutExecution.ts:21` | Inaudible under a film or a fan — and with a film the eyes are not on the numbers. |
| G9 | RPE entered in the workout summary is stored on the execution only; nothing copies it to the activity feedback. | `WorkoutActivityMatchingService.link` | After import the blocking "session RPE required" dialog asks again for the same ride. |
| G10 | Only 11 system templates (3 steps each); the template controller has `GET` and `DELETE` only — no create, no import, no builder. | `WorkoutTemplateController.java` | Little variety compared with what the user had in TrainerRoad. |
| G11 | No open-ended "just ride" entry: the player needs a scheduled workout with steps. Open steps are supported by the runner, but no template uses one. | `V26__seed_workout_templates.sql` | A 90-min film ride needs "Endurance Base" from the library. |
| G12 | Hardware unknowns: Suito control-point behaviour, quality of the Suito's estimated cadence (cadence cues may nag), whether the Garmin strap speaks Bluetooth (ANT+-only straps are invisible), Chromium-on-Linux flags. Two aborted test executions exist (27 s, 157 s), no real ride. | — | Unknown until the checklist is run. |
| G13 | Phone/tablet path is not set up: no `certs/`, no `secrets/` (LAN HTTPS + password). iOS has no Web Bluetooth at all. | `docs/LAN_ACCESS.md` | First rides will happen on the machine that runs the stack. |
| G14 | Profile FTP is 230 W; the last ride was 2026-09-06. | profile | ERG targets from a stale FTP after a 3.5-month break. |

Foundations already present but unused: the FTMS slope command (`encodeSetIndoorBikeSimulation`, `ftmsControlPoint.ts:63`) and heart-rate targets in the step schema (`heartRateBpmLow/High`) — neither is used by the trainer controller.

### 1.3 The machine in front of the trainer (checked)

The stack runs on a laptop: one built-in HiDPI display (3840×2400, ≈1920×1200 logical at 200 %; physical size not reliably reported), GNOME on Wayland, Bluetooth adapter powered, Chromium 158 and Vivaldi installed (Firefox has no Web Bluetooth). `http://localhost` is a secure origin, so this laptop can run the cockpit today without the LAN setup. Consequences: film and numbers share one laptop screen (the band's numerals need to stay ≥ ~64 px logical; check from the saddle), and always-on-top windows are not guaranteed on GNOME Wayland (matters for Picture-in-Picture).

## 2. The media idea — options against real constraints

### 2.1 Constraints

- **YouTube embed rules** (Required Minimum Functionality): player ≥ 200×200 px; **no overlays or other elements in front of any part of the player**; the embedder must send an HTTP `Referer` (missing → error 153). Videos whose owner disabled embedding fail (errors 101/150). So "film *under* the interface" is not allowed for YouTube; "film *beside* the interface" is.
- **Arbitrary pages**: most sites forbid framing (`X-Frame-Options` / CSP `frame-ancestors`): news sites, Netflix, Max, Disney+, Prime. A header-stripping proxy is fragile, breaks logins and DRM, and is a security hole — not an option.
- **Background tabs** (G5): the cockpit must stay a visible page, or its ticking must stop depending on timers.
- **Wake Lock** is released when the page is hidden.
- **Web Bluetooth**: Chromium desktop and Chrome on Android over HTTPS only; needs a click to pair; no iOS.
- **Document Picture-in-Picture**: desktop Chromium ≥ 116 only (not Android), needs a click, the window cannot navigate and dies with the opener; "always on top" depends on the window manager (GNOME Wayland: unverified).
- **Readability**: the rider sits 1–1.5 m from a laptop screen. Power vs target, step countdown and "what is next" must stay large; everything else can go.
- **Binding decision to change**: `DECISIONS.md` says "Trainer cockpit … controls and numbers only, no video or avatars." The user's request replaces it; proposed wording in 2.4.

### 2.2 Options

| Option | Works with | Platforms | Throttling-safe | Code | Verdict |
|---|---|---|---|---|---|
| A. Two windows side by side (cockpit + any player) | everything | desktop | yes, while the cockpit window stays visible | none | **Use today.** Baseline; easy to break by maximising the film. |
| B. Second screen (TV/monitor on HDMI, or "Cast tab" from the browser menu) | everything | desktop | yes | none | **Use if a TV is near the trainer.** Best picture, zero code. |
| C. Browser video PiP: pop the *video* out of its tab over a full cockpit | sites with a normal `<video>` | desktop | yes (cockpit tab stays active) | none | Tip only; small window covers part of the cockpit; same Wayland caveat as E. |
| **D. Media mode in the cockpit page: content area + numbers band** | YouTube videos/playlists (embed), local video files, direct video URLs, embeddable pages, local PDF (desktop) | desktop + Android (portrait: video on top) | yes by construction (one visible page) | S–M, frontend only | **Recommended.** |
| E. Floating HUD (Document PiP) over any app or tab | everything, including Netflix, e-book readers, PDFs | desktop Chromium only | only after G5 is fixed | S after D (reuses the band) | **Second step, after a 5-minute spike** on GNOME Wayland. |
| F. HUD drawn over the video | local files only (forbidden for YouTube) | all | yes | S | Skip for now: the band below works for every source; revisit for local files if the band feels too costly in height. |
| G. Generic URL panel | only sites that allow framing | all | yes | free inside D | Include inside D with an honest hint and an "open in a new window" fallback. |
| H. Reader mode (backend fetches the article, extracts text, big type, auto-scroll) | articles | all | yes | M, backend + frontend, new dependency | Later, only if the user really reads on the bike (question Q4). |
| I. Casting integration (Presentation / Remote Playback API) | castable URLs only (not local blobs) | — | — | M | Skip: the browser's own "Cast tab" already does it. |
| J. Download YouTube for offline | — | — | — | — | Skip: against YouTube's terms. |

### 2.3 Recommendation: D, then E

Why D first:

1. One page, always visible: no timer throttling, the Wake Lock holds, Bluetooth stays connected. It removes G5 for the main use case instead of working around it.
2. It is the only option that also works on an Android phone or tablet (E does not exist there).
3. It is compliant: the numbers sit in their own band, nothing covers the YouTube player, the page sends a `Referer`.
4. Only an in-page player can cooperate with the workout: pause the film when the ride auto-pauses, lower its volume for the interval cue, one fullscreen for both.
5. Small and frontend-only: `CockpitViewModel` already carries every value the band needs; `@/ui` already has the compact parts (`PlayerReadout size="sheet"`, `StepProgress`, `PowerProfileThumb`, `RoundAction`). No new dependency.

Honest limits of D: embedded YouTube is a reduced YouTube (no search or recommendations; signed-in/Premium state depends on the browser's third-party-cookie setting; some videos refuse embedding). The comfortable pattern is one unlisted "Trainer" playlist on YouTube whose link the dock remembers. Streaming services never work in D — that is what E (or B) is for.

### 2.4 Decision text to propose (replaces the cockpit line in `DECISIONS.md`)

> **Trainer cockpit** is built only from `@/ui`; its own UI is controls and numbers — no avatars, no app-made video. An optional media mode shows content the user chose (YouTube, local file, page) next to a compact band of numbers; nothing is drawn over a YouTube player (YouTube embed rules). Why: indoor rides are long; the user wants to watch while the trainer holds the plan.

## 3. Features, ranked by value for this user

Scope: S ≤ 1 session, M 1–2, L 3+. "Sim" = `?devices=sim`.

### F0 — First-ride readiness (rank 1, S, do first)

Not a feature, but without it the first rides disappoint. All items are frontend except the template.

| Item | Change | Test |
|---|---|---|
| F0.1 Clock follows the pedals (G1, G2) | New executions begin paused (send `PAUSE` right after `start`, before navigating — no backend change). A pure rule + small hook: auto-resume when trainer power > 0 for 3 s; auto-pause when power is 0 or missing for 5 s (covers a lost link); a pause the rider pressed stays paused until the rider resumes. Setting to switch it off. | Unit: rule table (start, stop, dropout, manual pause not auto-resumed, reload = manual). E2e sim: add `setPedalling(false)` to the rig; assert pause/resume and the `PAUSE`/`RESUME` events. Hardware: stop for 10 s mid-interval. |
| F0.2 Recording on by default (G3) | Default from a global "last choice" key instead of `false`. | Unit: default on, per-ride override kept. |
| F0.3 "Finish" means finish (G7) | Completes when the current step is open-ended or ≥ 90 % of the planned time is done; otherwise confirm → abort as today. | Unit on the decision; e2e sim on an open step. |
| F0.4 Free ride template (G11) | Flyway `V74`: one system template with a single open step and no power target ("Jazda swobodna"). Verify `WorkoutStepExpander` and the library start accept it. | Backend unit for expansion; e2e: start → cockpit in free mode. |
| F0.5 Ticks that survive a hidden tab (G5) | **Verify first** on hardware: hide the cockpit tab for 7 min, then count FIT samples and time a step change (Chromium flag `--enable-features=IntensiveWakeUpThrottling:grace_period_seconds/10` shortens the wait). If confirmed: drive the reconcile and the 1 Hz tick from incoming Bluetooth notifications (events are not throttled), keep the interval as fallback, and fill missed seconds with the last value (hold ≤ 3 s, as `PowerTimeline` does). The simulator cannot prove this — it is timer-driven itself. | Unit with `FakeBleTransport` and frozen timers: notifications alone advance samples. Hardware: the 7-min check again. |
| F0.6 Audible cues (G8) | One shared `AudioContext`, 3-2-1 beeps, volume setting, a visible flash of the step block. | Unit on cue timing; manual with a film playing. |
| F0.7 Hardware checklist run by the user (G6, G12) | Extend `docs/WORKOUT_EXECUTION_PWA.md`: Chromium flags (`#enable-experimental-web-platform-features` — Web Bluetooth on Linux and `getDevices()` for auto-reconnect; the app's hint names `#enable-web-bluetooth`, check which one this Chromium needs), 7-min hidden tab, reload mid-ride, cadence plausibility in ERG, strap visible over Bluetooth, readability of the numbers from the saddle. | The checklist itself. |

Dependencies: none. A 10-minute smoke test (pair, see watts, ERG reacts) can be done today on the current build, before any change.
Risks: auto-resume while spinning lightly during a break (hence "manual pause stays manual"); the Suito may report residual power at standstill — pick the threshold on hardware.

### F1 — Media mode in the cockpit (rank 2, S–M, frontend only)

**Value**: the explicit request; makes 60–120 min rides bearable; matches TrainerRoad's minimised mode.

**Scope**
- `cockpit/CockpitMediaView.tsx` (props only, same `CockpitViewModel`): media area fills the page, band below it — power with target and compliance colour, step countdown + name, "next" line, HR, cadence, elapsed/remaining, thin profile with playhead, pause / skip / intensity / devices / leave media mode. Phone portrait: media on top, band under it. Story `Reference/Screens/Player media`.
- `cockpit/media/mediaSource.ts`: pure `parseMediaSource(text)` → `youtube` (watch, `youtu.be`, shorts, playlist, start time) | `video` (direct media URL) | `page` (anything else) | null.
- `cockpit/media/MediaDock.tsx`: YouTube `<iframe>` (`allow="autoplay; encrypted-media; picture-in-picture"`, `referrerpolicy="strict-origin-when-cross-origin"`, `fs=0` so the cockpit's own fullscreen is used); local file → `<video controls>` from an object URL (also accepts PDF on desktop); page → `<iframe>` plus a hint "this site may refuse embedding → open in a new window".
- A "media" button in the cockpit header; last sources and a default playlist link in `localStorage`; fullscreen button for the whole cockpit (Fullscreen API).
- Cooperation with the ride: pause/resume the media with the workout (YouTube via `postMessage` player commands, `<video>` directly) — a toggle, on by default; duck the volume for the cue.
- `DECISIONS.md` update (2.4), `FEATURE_MAP` row, `WORKOUT_EXECUTION_PWA.md` section, i18n pl + en.

**Dependencies**: none on hardware (fully testable in sim). Nicer with F0.1 (pause-with-ride) and F0.6 (cues).

**Risks**
- Keyboard focus: after a click inside the YouTube iframe, cockpit shortcuts stop until the rider clicks the band. Mitigate with band buttons and own play/pause control so the iframe rarely needs a click.
- Local files play only what the browser decodes (MP4/WebM, most MKV with H.264/AAC; no AC3/DTS audio, `.srt` needs a 10-line conversion to VTT — add only if asked).
- Embedded YouTube shows ads without Premium/third-party cookies; some videos refuse embedding → fallback button "open on YouTube" (then option A or E).
- Privacy: loading a video contacts Google from the browser — user-initiated, nothing from the app is sent.
- Bundle: code stays in the lazy workout chunk; no dependency.

**Tests**: unit `parseMediaSource` (all URL shapes, garbage → null), band model render; Storybook story + axe; e2e sim with YouTube requests stubbed (`page.route`) — iframe `src`, band numbers update, pause-with-ride, portrait layout without horizontal scroll, a tiny WebM fixture for local video; manual on the laptop from the saddle (readability).

### F2 — The ride saves itself: Strava upload + immediate import (rank 3, M, backend + small frontend)

**Value**: closes the loop (G4, G9). After "Finish" the ride appears in History with TSS, PMC, HR model and compliance within a minute, with per-step laps — no files, no second device.

**Scope**
- Port + adapter (skill `external-integration`): `POST /api/v3/uploads` (`data_type=fit`, `trainer=1`, name = workout name, description with the execution id — the matching service already recognises that marker — and `external_id`), poll `GET /uploads/{id}` a bounded number of times, then run the existing single-activity import so `matchImported` links it as `EXPLICIT`.
- Opt-in setting in Settings → Integrations; requesting scope `activity:write` only when switched on (re-authorisation), storing the granted scopes.
- Upload state on the execution (Flyway: status + Strava activity id), idempotent (never twice; Strava also rejects identical files).
- Copy the execution's RPE into the activity feedback on link when none exists.
- Summary screen: "sending… / saved — open the ride / failed — download FIT".

**Dependencies**: F0.2 (recording on); a real recorded ride for the live check; user's choice Q2.

**Risks**: Strava rate limit (the metadata job already hits it); duplicates if the Edge 530 also records and syncs — the setting must be exclusive ("app uploads" or "Garmin records"); write scope is a bigger permission than today.

**Tests**: WireMock for the adapter (success, still-processing, duplicate, 401 without scope, 429); service unit tests for idempotency and RPE copy; MockMvc; frontend unit for the summary states; one real 5-minute upload.

**Alternative, not recommended**: import the recording directly as a local activity. Instant and Strava-free, but creates two sources of truth and a de-duplication problem when the same ride later arrives from Strava.
**Zero-code alternative**: keep recording on the Edge 530 over ANT+ as in earlier winters; matching by time window already works.

### F3 — Heart-rate target mode (rank 4, M, frontend only)

**Value**: the trainer adjusts power to hold a chosen pulse (default mid Z2 from LTHR 171 → about 130 bpm). Sit, watch, stay in the zone — no dependence on a stale FTP (G14), and it fits the app's HR-centred science. As far as I know TrainerRoad has no such mode (not checked).

**Scope**: pure `devices/hrController.ts` (slow controller: one correction every 20–30 s, ≤ 5 W per step, power floor and ceiling as % FTP, warm-up ramp, hold power when HR is missing > 10 s); a fourth control mode "HR" next to ERG / resistance / free with bpm ± buttons; the band shows HR as the primary figure in this mode; i18n.

**Dependencies**: F0 hardware test (ERG proven, strap on Bluetooth).

**Risks**: HR lags 30–60 s → overshoot if tuned fast; cardiac drift lowers power over a long ride (expected — say so in the UI); compliance stays `UNKNOWN` for such rides (no power target) — acceptable.

**Tests**: unit against simulated HR responses with several time constants (settles within ±3 bpm, never leaves the power bounds, holds on dropout); e2e sim; a 20-minute hardware ride.

### F4 — Ramp test → FTP suggestion (rank 5, S–M)

**Value**: a current FTP after the break (G14), measured on the Suito that will hold the targets all winter.

**Scope**: Flyway template "Test rampowy" (1-min steps, +6 % FTP each, from 46 %); frontend result from the recorded samples (best 60 s mean × 0.75) shown in the summary with "set as FTP" → existing `PUT /profile`. Never automatic — consistent with the decision that estimates are suggestions.

**Dependencies**: F0.1 (the test ends when the rider stops), F0.3 (ending early is a completed test).

**Risks**: one profile FTP serves indoor and outdoor power sources (Suito vs the bike's meter may differ by a few percent); activity metrics use the current FTP for every ride (known limitation) — Q5.

**Tests**: unit (best-minute window, incomplete test → no result); hardware: one real test. The simulator never "fails", so no e2e for the result.

### F5 — Workout import (ZWO) (rank 6, M, backend + frontend)

**Value**: variety (G10) — any workout exported from Zwift-format libraries, or the user's TrainerRoad favourites rebuilt. Needed if the app is to replace TrainerRoad (Q6).

**Scope**: `POST /api/v2/workouts/templates/import` (multipart) with a parser mirroring `ZwoEncoder` (SteadyState, Warmup, Cooldown, Ramp, IntervalsT, FreeRide, text events → step instructions); "Import" in Plan → Library. An in-app builder is a larger, separate step — later.

**Risks**: dialect differences between ZWO producers; cadence targets.
**Tests**: parser unit tests with fixture files and a round trip through `ZwoEncoder`; MockMvc; frontend test for the dialog.

### F6 — Floating HUD (Document Picture-in-Picture) (rank 7, S after F1)

**Value**: the numbers float over anything — Netflix, an e-book reader, a PDF, a game. Covers what F1 cannot embed, and "reading" without building a reader.

**Scope**: button in the cockpit (feature-detected); `documentPictureInPicture.requestWindow`, render the F1 band into it through a portal (MUI styles need an emotion cache targeting the new window's `<head>`).

**Dependencies**: F1 (band), **F0.5** (the cockpit tab will usually be hidden), and a **5-minute spike first**: does the window stay on top of a fullscreen video in Chromium on GNOME Wayland? If not: start Chromium with `--ozone-platform=x11`, or use GNOME's "Always on Top" — and decide whether that is acceptable.

**Risks**: desktop Chromium only; window-manager behaviour; closes if the cockpit tab is closed.
**Tests**: unit with a fake window (portal renders, cleanup on close); manual on the laptop.

### F7 — Ride your own route (slope mode) (rank 8, L)

**Value**: uses what only this app has — the user's own routes and rides with elevation. The Suito follows the gradient of a saved route or a past ride; position moves on the profile and the map; later a "ghost" of the original ride. In media mode the map takes the content area.

**Scope**: `Trainer.setSimulation` (the command encoder exists), control mode "route" in `TrainerSession` (gradient at the distance ridden, smoothed, difficulty %, capped), route picker, `@/ui` `ElevationProfile` + `LeafletMap` with a position marker, optional positions in the FIT (Strava virtual ride; virtual rides are already kept off the heatmap). Frontend-only in a first version.

**Dependencies**: hardware test (does the Suito accept slope mode over FTMS), F0.4 (open-ended ride).
**Risks**: Suito behaviour, descents, scope creep towards a game — keep the decision "no avatars".
**Tests**: unit (gradient lookup, smoothing, encoding); extend the simulator with slope; e2e sim; hardware.

### Later or skip

| Idea | Verdict | Reason |
|---|---|---|
| Reader mode (H) | Later, ask first | Reading works only at easy intensity; F1 (embeddable pages, PDF) and F6 (any reader app) cover most of it without a new backend dependency. |
| Readiness-aware start ("readiness low → start at −5 %") | Later | Cheap and fits the app's data, but intensity ± already exists; revisit after real rides. |
| Live cardiac-drift readout for Z2 rides | Later | Useful with F3; needs a few rides to tune. |
| Instant evaluation from the app's own samples | Skip | F2 delivers the evaluation within a minute through the existing pipeline. |
| Spoken cues (TTS) | Skip | Polish voices in Chromium on Linux are poor; beeps + flash do the job (Q7 if wanted). |
| Power from the bike's meter instead of the Suito ("power match") | Ask (Q5) | Only worth it if indoor/outdoor numbers must agree exactly. |
| Pre-ride lobby screen | Skip | F0.1 solves the same problem with far less code. |
| Phone as a remote for the cockpit | Skip | Needs a push channel; a cheap Bluetooth keyboard/remote already drives the shortcuts. |
| Garmin Connect upload, ANT+, spin-down calibration, avatars/virtual world, multi-rider, smart fan | Skip | Blocked by Garmin's programme / niche / against a decision / no value for one rider. |

## 4. Suggested order

| Step | Content | Who | Size |
|---|---|---|---|
| 0 | Smoke test on the current build (10 min): pair Suito + strap in Chromium at `http://localhost`, see watts, change ERG. Ride with options A/B (two windows or TV) and the recording switch on. | user | today |
| 1 | **F0** — clock follows pedals, recording default, finish semantics, free ride, cues; checklist extended. | agent | S |
| 2 | Full hardware checklist including the 7-min hidden tab → then F0.5 if confirmed. | user + agent | S |
| 3 | **F1** — media mode (can start in parallel with step 2; no hardware needed). | agent | S–M |
| 4 | **F2** — Strava upload + import + RPE carry-over (independent of F1: backend-heavy, can run in parallel). | agent | M |
| 5 | **F3** — HR-target mode. | agent | M |
| 6 | **F4** ramp test, then **F5** ZWO import. | agent | S–M, M |
| 7 | F6 spike → floating HUD; F7 route mode when the basics have proven themselves. | agent | S, L |

First useful slice = steps 1–3: the rider starts pedalling and the clock starts, a film plays above the numbers, the ride is recorded, "Finish" finishes.

Per feature: new branch `feat/<name>`, TDD, knowledge update per `docs/agents/WORKFLOW.md` (FEATURE_MAP player row, DECISIONS, `docs/WORKOUT_EXECUTION_PWA.md`), `docker compose up -d --build` at the end.

## 5. Open questions for the user

- **Q1 — Screen.** What stands in front of the trainer: this laptop alone, the laptop plus a TV/monitor, or a phone/tablet (Android or iPhone)? An iPhone/iPad cannot run the cockpit; a phone needs the LAN HTTPS setup first.
- **Q2 — Recording.** Should the app record and upload to Strava by itself (needs the Strava write permission), or will the Edge 530 keep recording as in earlier winters? Not both — that creates duplicates.
- **Q3 — What you watch.** Mostly YouTube, local film files, or streaming services (Netflix, Max…)? Streaming cannot be embedded — it decides how soon the floating HUD (F6) matters.
- **Q4 — Reading.** What would you read on the bike: web articles, PDFs, e-books? Or leave reading out for now?
- **Q5 — FTP and power source.** One FTP for indoor and outdoor, measured on the Suito? Is there a power meter on the bike that goes on the trainer?
- **Q6 — TrainerRoad.** Keep it this winter or replace it? Replacing raises the priority of workout import and the ramp test.
- **Q7 — Decision change.** OK to replace "no video in the cockpit" with the wording in 2.4? Beeps only, or do you want spoken cues?
- **Q8 — Heart-rate strap model.** HRM-Dual / HRM-Pro / HRM 600 work over Bluetooth; older ANT+-only straps do not.

## 6. Not verified

- Nothing was run on real hardware; every Bluetooth statement is from code and documentation.
- Whether Chrome exempts pages with an active Web Bluetooth connection from intensive timer throttling — no source found either way; F0.5 starts with a measurement.
- Document PiP "always on top" on GNOME Wayland with Chromium 158 — community reports conflict; spike before F6.
- Strava upload parameters (`trainer`, duplicate rules) from Strava's docs and client libraries, not from a live call.
- Whether `WorkoutStepExpander` and the Plan library accept a template with one open step and no duration (F0.4).

## Sources

- Chrome timer throttling (1/s, 1/min after 5 min hidden, audio/WebRTC exemptions): https://developer.chrome.com/blog/timer-throttling-in-chrome-88
- Web Bluetooth platform support, user gesture, secure context: https://developer.chrome.com/docs/capabilities/bluetooth
- `getDevices()` behind a flag: https://github.com/mdn/browser-compat-data/blob/main/api/Bluetooth.json , https://googlechrome.github.io/samples/web-bluetooth/get-devices-async-await.html
- Document Picture-in-Picture (desktop only, cannot navigate, never outlives the opener): https://developer.chrome.com/docs/web-platform/document-picture-in-picture
- Document PiP not on Android: https://groups.google.com/a/chromium.org/g/blink-dev/c/JTPl7fM64Lc
- YouTube Required Minimum Functionality (200×200, no overlays, Referer): https://developers.google.com/youtube/terms/required-minimum-functionality
- YouTube error 153 and Referrer-Policy: https://til.simonwillison.net/youtube/fixing-153-embed
- Strava uploads: https://developers.strava.com/docs/uploads/
- PiP always-on-top on Wayland (community reports): https://forum.vivaldi.net/post/753994 , https://bugzilla.mozilla.org/show_bug.cgi?id=1621261
