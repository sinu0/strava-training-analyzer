# Workout execution and PWA

[← README](../README.md)

## Secure access from a phone on the LAN

Service Worker, PWA install and Screen Wake Lock require a secure origin. localhost is an
exception only on the same device; http://192.168.x.x is not a working PWA environment.

1. Create a local, trusted certificate:

       tools/setup-lan-https.sh 192.168.1.20

2. Install the local CA from `mkcert -CAROOT` as trusted on the phone.
3. Start the HTTPS variant:

       docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build

4. Open https://192.168.1.20, confirm the padlock shows no warning and install the app.

The UI shows an explicit warning when the origin cannot provide PWA/offline. The base Compose
stays bound to loopback; the HTTPS override deliberately exposes only port 443.

## Offline model

The active execution snapshot is stored in IndexedDB, with a recoverable copy in localStorage.
Pause, resume, step, LAP and intensity are applied locally at once. When the network drops,
idempotent changes go to an ordered queue and are sent on the next online event. The timer
rebuilds state from timestamps; the UI interval only refreshes the view.

The Service Worker caches a minimal app shell and visited static assets. A new worker does not
call skipWaiting while an active workout is stored, so an update never reloads the player
mid-session.

## One device at a time

The server allows one active workout and remembers which browser holds it (`device_id`, name, last
seen; V80). The player claims it on opening and every 5 s (`POST …/executions/{id}/claim`). When
another device has it, the player and the scheduled-workout page name that device and offer to take
the workout over or end it. After a takeover the old player lets go within about 5 s (up to a minute
in a hidden tab without trainer readings): its clock stops, it disconnects the trainer and sensors
and uploads its part of the recording; actions it still sends or had queued offline are refused
(409). The new device starts paused and pairs the devices itself. Bluetooth pairing, the power trace
and the recording switch belong to the browser, so the summary there counts from the takeover.
Between tabs of one browser the lock is in localStorage and can be taken the same way.

## Garmin and export

FIT is encoded with the official com.garmin:fit SDK. File ID has a random unique serial,
messages are written as File ID → Workout → Workout Step, and repeats, open steps and
FTP-percentage targets use the current FIT profile. Exporting a scheduled workout always uses
the snapshot and FTP stored in the plan.

Automatic Garmin Connect upload is not implemented. The GARMIN capability stays UNAVAILABLE
until the app gets access to the Garmin Connect Developer Program and implements the official
OAuth 2.0. Downloading FIT/ZWO and copying FIT over USB to Garmin/NewFiles is the supported
fallback.

How the files map the steps (`infrastructure/export/ZwoEncoder`, `FitWorkoutEncoder`): a power range is
written at its middle (as the player rides it); ZWO has no heart-rate target, so heart-rate or target-less
steps become `FreeRide` with the target as a nested cue; an open step is a 1 h `FreeRide` to skip out of;
a cooldown is written start → end (high → low, as Zwift reads it); an interval without rest is one block
in ZWO and has no rest step in FIT. FIT ramps are a range target (the Garmin rides its middle).

## Trainer mode (Bluetooth)

The player at `/workout/:id` is a trainer cockpit: live power (3 s), cadence and heart rate,
the current step with countdown and zone, interval plan, profile with the ridden power and
ERG / resistance / free-ride control. Keyboard shortcuts: space pause, ↑/↓ intensity ±1%,
→ skip step, ← repeat step.

Devices connect via Web Bluetooth:

- trainer — Fitness Machine Service (FTMS 0x1826), e.g. Elite Suito: data from Indoor Bike Data,
  control via Control Point (ERG, resistance); Cycling Power (0x1818) fallback is read-only;
- HR strap — Heart Rate Service (0x180D), e.g. Garmin HRM-Dual / HRM-Pro / HRM 600
  (older ANT+-only straps are not visible to the browser);
- power pedals (optional) — Cycling Power Service (0x1818), e.g. Favero Assioma, next to the trainer: their
  power and cadence go to the screen, the metrics and the FIT recording, the trainer still holds the resistance.
  When the pedals are silent for 3 s the trainer's values take over. The trainer holds ERG
  by its own meter, so the app corrects the watts it sends until the pedals average the target (`pedalCorrection.ts`:
  8 s to settle, 12 s average, ≤ 5 % per correction, ≤ ±15 % in total; not below 60 rpm). One connection is read, so Assioma DUO needs "Unified Channel L"
  (Favero app) and the left pedal; the devices panel shows both powers side by side — half means one side only.

After a disconnect the app reconnects with backoff (1 → 30 s) and restores the ERG target.
Pause and workout end release the trainer resistance.

The clock follows the pedals (`pedalClock.ts`): a new execution starts paused, ≥ 10 W for 3 s
starts it, and 5 s without power (stopped or link lost) pauses it. A pause the rider pressed
stays until the rider resumes; without a paired trainer or pedals the clock is manual. "Auto-pauza" in
the devices panel switches it off. "Zakończ" completes the workout when the step is open-ended
or ≥ 90 % of the planned time is ridden, otherwise it asks and aborts. The plan then becomes
COMPLETED, PARTIAL (an abort after 5 min of riding) or SKIPPED (a shorter abort); a plan already
done keeps its status and ride. Compliance is the time spent inside the power target (a
single-value target counts ±3 % FTP); heart-rate mode rides get no power score.
Route mode ignores the power targets too, so use it on a free ride. Free ride: Plan → Library →
"Jazda swobodna" (one open step, no target). Cues: 3-2-1 beeps before a timed step
ends, a higher tone on the next step and a blinking step block; volume slider in the devices
panel. Trainer notifications drive the 1 Hz tick and the clock (timers are only a fallback),
so a hidden cockpit tab should keep its pace — confirm with the hidden-tab check below.

Browser requirements: Chrome/Edge on desktop (Linux with BlueZ; if the device picker does not
open, enable `chrome://flags/#enable-web-bluetooth`) or Chrome on Android over HTTPS (see the
LAN section). Safari/iOS does not support Web Bluetooth.

Demo mode without hardware: add `?devices=sim` to the player URL — trainer and strap are
simulated deterministically (the e2e tests use the same mode).

### In-app recording (optional)

The "Nagrywaj przejazd w aplikacji" (record ride in app) switch in the devices panel stores 1 Hz
samples (power, HR, cadence, speed) in IndexedDB in 60 s chunks. After the workout the chunks
are sent idempotently (`POST /api/v2/workouts/executions/{id}/samples`) and the summary offers a
FIT file (`GET /api/v2/workouts/executions/{id}/export/activity.fit`, official Garmin FIT SDK:
records, one lap per step, indoor cycling session). When off: the Garmin records the ride and
the evaluation arrives after Strava sync. If a Garmin records in parallel, let it only read data
from the Suito — the trainer listens to one controlling app.

## Media mode

The film button in the cockpit header opens media mode: the content fills the page and the numbers move to a compact band (power with target and compliance colour, step name and countdown, next step, HR, cadence, elapsed / remaining, thin profile with the playhead, intensity, pause, skip, devices, fullscreen, leave). Portrait: media on top, band below; short landscape: band as a right column. It works from ~360 px wide, so it fits one half of Android split screen.

- Sources: a pasted link (`parseMediaSource`) — YouTube (watch, `youtu.be`, shorts, playlist, start time), a direct video file, any page — or a local file (`<video>` from an object URL; PDF opens in a frame on desktop). The five latest links are kept in `localStorage` (`strava-analizator.workout-media`).
- YouTube is embedded with the JS API on, `referrerpolicy=strict-origin-when-cross-origin` and its own fullscreen off. Nothing is drawn over the player (YouTube embed rules); some videos refuse embedding — use "Open on YouTube".
- "Pause with the workout" (on by default): pausing the ride pauses the media (YouTube via `postMessage` commands, `<video>` directly) and resuming plays it. Autoplay may need one tap on the player.
- `MediaDock` takes `ducked`: set it while a cue sounds to lower the volume to 30 % (the audible-cue code only has to flip it).
- Pages: Netflix, Max, Disney+, Prime and most news sites forbid framing. On Android open them in a new window in split screen next to the cockpit (the frame shows a hint). Android Chrome does not render PDF in a frame — the dock offers "open in a new tab".
- Clicks inside the YouTube frame take keyboard focus: the shortcuts work again after a click on the band.
- Test: unit (`mediaSource`, `CockpitMediaView`), story `Reference/Screens/Player media`, e2e `e2e/tests/trainer-media.spec.ts` (simulator, YouTube stubbed, WebM fixture). Manual: Android tablet over LAN HTTPS, YouTube playlist, read the band from the saddle.

## Manual device test

- install the CA and verify HTTPS without a warning;
- install the PWA on Android and iOS;
- start a workout, turn off the screen or switch apps for 7 minutes and come back (timers are throttled hard after 5 min hidden);
- reload the page and restart the phone, then resume the same step and time;
- disconnect the network, pause, LAP and change intensity, restore the network and check sync;
- confirm sound, vibration and Wake Lock or an explicit device fallback;
- download the FIT, copy it to Garmin/NewFiles, then open the workout on a physical Garmin.

### Trainer and strap (Elite Suito + Garmin HRM)

- Chrome on Linux and Android: connect the Suito and the strap from the "Urządzenia" (Devices) panel, check name, battery and capabilities (ERG, resistance);
- in ERG change the step and intensity ±5% — trainer resistance should change within ~1 s;
- switch to "Opór" (Resistance) and move the slider, then "Wolna" (Free) — the trainer should stop controlling;
- pause releases resistance, resume restores the target;
- remove the strap / turn off the trainer for ~10 s — status "utracono — ponawiam…" (lost — retrying), then automatic recovery;
- enable recording, ride a few minutes, finish, download the FIT and open it in Garmin Connect or upload it to Strava.

### Power pedals (Favero Assioma DUO + Suito)

- connect the Suito first, then the pedals (left, name ends with L): the pedals card shows both powers; note the difference at steady ERG;
- hold one ERG step for a minute or two: the pedals' average should come to within ~2 W of the target, and the hint under the control modes shows the watts sent to the trainer;
- unclip the left foot and pedal with the right one: power must not fall to 0, else only the left side is sent;
- turn the pedals off mid-ride: the figure goes on from the Suito after ~3 s and returns with the pedals.

### First rides on Android (tablet/phone over LAN HTTPS)

- Open the app over `https://<LAN IP>` in Chrome on Android with no certificate warning (LAN section above); the devices panel must not say Web Bluetooth is unavailable (no flag is needed on Android over HTTPS).
- Reload the cockpit: do the Suito and the strap reconnect without the chooser? If not, auto-reconnect (`navigator.bluetooth.getDevices()`) is behind a flag in this Chrome — try `chrome://flags/#enable-web-bluetooth-new-permissions-backend`, else `#enable-experimental-web-platform-features`, and note which one worked here.
- Desktop Chromium on Linux: note whether `#enable-web-bluetooth` or `#enable-experimental-web-platform-features` was needed (the app's hint names the first).
- Start a workout: the clock stays at 0:00 while pairing and starts ~3 s after you pedal.
- Suito residual power: stop pedalling and watch the power figure — it must fall below 10 W (`PEDALLING_MIN_WATTS`), else auto-pause never fires; report the value seen.
- Stop pedalling for 10 s mid-interval: the clock pauses after ~5–8 s and resumes ~3 s after you pedal again; a pause you press stays paused while you pedal.
- Hidden screen: switch to another app (or another tab) for 7 min mid-workout, with recording on; back in the cockpit the step changes happened on time (ERG followed) and the FIT has ~1 sample per second for that period.
- Reload the page mid-ride: the same step and time come back; a ride auto-paused before the reload resumes when you pedal.
- Cues: with a film or a fan running, the 3-2-1 beeps are audible at the chosen volume and the step block blinks; the slider plays a test beep.
- Readability from the saddle: power, countdown and step name readable at riding distance on this screen, in portrait and landscape; note what is too small.
- "Zakończ" on a free ride or after ≥ 90 % of the workout shows "Trening ukończony"; earlier it asks before aborting.
- Reader mode (media mode → paste an article link): does it open as large text, is it readable from the saddle at the default size, and do A−/A+ help?
- Heart-rate mode (Sterowanie → Tętno, strap connected): ride 20+ min at the default target. Does the pulse settle within ±3 bpm without swinging by more than ~5 bpm, and does power change gently (a step at most every 20 s)? If it hunts, note the swing and how long each cycle takes.
- Route mode (Sterowanie → Trasa, pick a hilly ride): does the load rise and fall with the gradient on the profile, is the change smooth, and is the speed believable on climbs and descents? Does coasting downhill keep the clock running? If it is too hard, lower the difficulty with −; note the gradient where the Suito stops following.
- Ramp test (Plan → Library → "Test rampowy (FTP)"): ERG climbs 6 % FTP a minute; ride to failure, press Zakończ — the summary shows the suggested FTP (best minute × 0.75) and saves it only with the button.
- Floating window (PiP button in the cockpit header): does it open on this Android, keep updating power/HR/target while you browse the YouTube app for 5+ min, and does ERG still follow the steps meanwhile?
- Calibration (devices panel, ride paused): does the Suito advertise spin-down (button shown, not the "not supported" note)? If yes, run it after a 10 min warm-up — note the speed window it asks for and whether it ends in "Kalibracja zakończona".
- Takeover: start on the phone, open the same workout on the tablet and take it over; does the phone let go of the Suito and the pedals so the tablet can connect, and how long does it take? Repeat with the phone's screen locked.
- Edge 530 records in parallel: confirm it only reads the Suito (the app controls ERG) and the ride is matched after the Strava sync.
