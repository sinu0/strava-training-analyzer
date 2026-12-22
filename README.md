# Strava Training Analyzer

A private, self-hosted app for cycling training analysis. It imports activities from Strava, calculates metrics (NP, TSS, IF, CTL/ATL/TSB, power curve, zones), helps plan training and runs workouts on a smart trainer.

![Dashboard, analysis and workout screens in light and dark mode, desktop and mobile](docs/images/showcase-collage.webp)
<sub>Today, a ride and the trainer cockpit with demo data — Storybook `Reference/Screens/*` ([design system](docs/DESIGN_SYSTEM.md)).</sub>

Your data stays on your machine: no subscription, no cloud account, just your Strava history in your own PostgreSQL.

### What it does

- **Today** — one recommendation for the day with the evidence behind it (load, form, recovery, weather), plus the next workout
- **Training load done carefully** — NP, TSS, IF, CTL/ATL/TSB, power curve and zones; unknown values stay unknown instead of turning into zeros
- **Form monitoring** — a heart-rate fitness model (cardiac cost at a given power), training state and blocks, session RPE, morning check-in, sensor-quality checks ([the science behind it](docs/FORM_MONITORING_SCIENCE.md))
- **History & analysis** — list, calendar, map, records, segments, period comparison
- **Plan** — calendar, workout library, load scenarios; import `.zwo` workouts from Zwift-format libraries
- **Routes** — a planner on a local Valhalla that prefers roads you already ride (heatmap) and cycle routes
- **More** — weather windows for riding, health, weight, optional AI explanation of the day and ride comments (your own API key)

### Indoor training on a smart trainer

The browser is the head unit: Web Bluetooth to an FTMS trainer and a heart-rate strap (tested target: Elite Suito + Garmin HRM), installable as a PWA on Android.

- **ERG, resistance, free ride and heart-rate mode** — in heart-rate mode a slow controller moves the ERG power so your pulse settles at the bpm you choose: ideal for easy zone 2 rides
- **Your own routes indoors** — pick a saved route or a past ride and the trainer follows its gradient, with your place on the profile and the map (tested on the simulator, not yet on a real trainer)
- **Clock that follows the pedals** — starts and pauses with your power, 3-2-1 step cues, trainer spin-down calibration
- **Watch or read while you ride** — YouTube, local video or a web page fills the screen under a translucent, auto-hiding overlay with power, heart rate and target; pages that refuse to be embedded open in a large-text reader mode; a floating picture-in-picture window keeps the numbers on top of other apps
- **Ramp test** with an FTP suggestion, ride recording with FIT export, workouts matched to the Strava activity afterwards

Runs locally (bound to `127.0.0.1`) or on a home server behind a reverse proxy; dark and light theme, mobile-first. The UI is in Polish (default) and English.

## Quick start

Requires Docker 24+ with Compose and a Strava API application ([how to](docs/INSTALLATION.md#1-strava-api-application)).

```bash
cp .env.example .env        # fill in DB_PASSWORD, STRAVA_*, ENCRYPTION_KEY
docker compose up -d --build
```

Open **http://localhost** → **Ustawienia** (Settings) → **Połącz ze Stravą** (Connect with Strava), then **Dane i zadania** (Data & jobs) → **Pełny import** (Full import).

| Service | URL |
|---|---|
| App | http://localhost |
| API / Swagger | http://localhost:8080/swagger-ui.html |
| Database | localhost:5432 |

## Documentation

| Topic | File |
|---|---|
| Installation, `.env`, Docker, dev mode | [docs/INSTALLATION.md](docs/INSTALLATION.md) |
| First run, import, screens | [docs/USAGE.md](docs/USAGE.md) |
| Trainer mode, phone, PWA, Garmin | [docs/WORKOUT_EXECUTION_PWA.md](docs/WORKOUT_EXECUTION_PWA.md) |
| LAN access (HTTPS + password) | [docs/LAN_ACCESS.md](docs/LAN_ACCESS.md) |
| Backups | [docs/BACKUP_AND_RECOVERY.md](docs/BACKUP_AND_RECOVERY.md) |
| Development: tests, architecture, API contract | [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Troubleshooting | [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) |

## Tech stack

Java 21 · Spring Boot 3 · PostgreSQL 16 + PostGIS · React 19 · TypeScript · MUI · TanStack Query · Leaflet · Recharts · optional AI through any OpenAI-compatible API.

## License

[GNU GPL v3](LICENSE) — free to use, study and modify; derivative works must remain GPL v3.
