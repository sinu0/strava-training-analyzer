# Installation

[← README](../README.md)

## 1. Strava API application

1. Go to https://www.strava.com/settings/api and create an application.
2. **Website**: `http://localhost`, **Authorization Callback Domain**: `localhost`.
3. Copy **Client ID** and **Client Secret** into `.env` (or enter them later in the app's Settings).

The backend uses the callback URL `http://localhost:8080/api/auth/strava/callback`.

## 2. `.env` file

```bash
cp .env.example .env
openssl rand -hex 32      # → ENCRYPTION_KEY (encrypts Strava tokens — keep it safe)
```

| Variable | Required | Description |
|---|---|---|
| `DB_PASSWORD` | yes | database password |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` | yes* | Strava app credentials (*or set in Settings) |
| `STRAVA_WEBHOOK_TOKEN` | no | stored for a Strava webhook (also editable in Settings); no webhook endpoint exists yet |
| `ENCRYPTION_KEY` | yes | secret from the command above |
| `ENCRYPTION_KEY_PREVIOUS` | no | key rotation: the old key for one start — stored secrets are re-encrypted, then remove it. The backend refuses to start with a missing, malformed or the old public default key |
| `APP_TIMEZONE` | no | default `Europe/Warsaw` |
| `APP_FRONTEND_URL` | no | CORS origin and return address after Strava authorization (default in Compose `http://localhost`) |
| `COMPOSE_PROFILES` | no | optional services: `ai` (local Ollama), `ml`, `maps` |

### AI (optional)

The app is fully functional without AI. With it, Today explains the day and the ride page comments on the ride (in Polish).

1. Settings → AI: choose a provider with an OpenAI-compatible API (Claude, OpenAI, Mistral or your own address), enter the model and the API key, then **Save and check**.
2. Turn on **Day explanation and ride comments** below. From then on the app sends the provider the numbers of the day or ride (no name, ride title or route).

The key is stored encrypted in the database (`ENCRYPTION_KEY`). A local Ollama works without a key: `COMPOSE_PROFILES=ai`, address `http://ollama:11434/v1`. A 7B model was too weak in our tests (`scripts/ai-eval/README.md`).

### Day-form model (optional)

A Python sidecar (`ml/`, FastAPI + LightGBM + PyTorch CPU) trains the day-form model on your segment efforts. Historical weather is fetched from the free Open-Meteo archive (no key).

```env
ML_ENABLED=true
ML_BASE_URL=http://ml:8000
COMPOSE_PROFILES=ml        # or ai,ml together with Ollama
```

Then open **Data & jobs** and press *Train model* (or `POST /api/v2/form/jobs`).

### Route planner and road-matched heatmap (Valhalla, recommended)

A local [Valhalla](https://github.com/valhalla/valhalla) (compose profile `maps`) computes planner routes and their elevation profile, and snaps every ride to OpenStreetMap roads so the route heatmap shows one line per road with true pass counts. Nothing is sent to public routing services. Without Valhalla the planner shows straight lines and the heatmap is drawn from raw GPS — or opt into the public BRouter (route points are sent to brouter.de):

```env
ROUTING_ENGINES=valhalla            # valhalla,brouter = public fallback; brouter = without Valhalla
ROUTING_VALHALLA_URL=http://valhalla:8002
```

```env
MAP_MATCHING_ENABLED=true
MAP_MATCHING_BASE_URL=http://valhalla:8002
COMPOSE_PROFILES=maps      # combine with others: ml,maps
```

Pick the OSM regions (Poland + regions where you rode; needs the backend running) and start the service:

```bash
node scripts/valhalla-regions.mjs --write .env
docker compose --profile maps up -d valhalla backend
```

The first tile build downloads the regions from Geofabrik plus SRTM elevation tiles and takes ~15–25 minutes (Poland: ~2 GB OSM + ~0.3 GB elevation download, ~6–8 GB in the volume). An existing install without elevation is rebuilt in place from the stored extract: `VALHALLA_FORCE_REBUILD=True docker compose --profile maps up -d valhalla`, then when it is healthy recreate it without the variable (`docker compose --profile maps up -d valhalla`) so later restarts don't rebuild. Regions are read only on the first build — after you ride somewhere new, rerun the script and follow the rebuild commands it prints. *Settings → Maintenance → Rebuild heatmap* rematches every ride.

## 3. Docker (recommended)

```bash
docker compose up -d --build     # start / rebuild
docker compose ps                # status
docker compose logs -f backend   # logs of one service
docker compose down              # stop (data is kept)
docker compose down -v           # stop + DELETE the database
```

Variants: `docker-compose.https.yml` — [LAN access](LAN_ACCESS.md), `docker-compose.gpu.yml` — Ollama on GPU.

## 4. Development mode (hot reload)

Requires Java 21 and Node.js 24+.

```bash
docker compose up -d db                    # database only
cd backend && ./gradlew bootRun            # :8080, Flyway migrations run automatically
cd frontend && npm install && npm run dev  # :5173, /api proxied to :8080
```
