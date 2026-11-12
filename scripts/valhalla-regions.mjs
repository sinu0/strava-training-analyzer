#!/usr/bin/env node
// Picks Geofabrik OSM extracts for Valhalla map matching: base regions (default Poland) + the smallest regions you rode in.
// Usage: node scripts/valhalla-regions.mjs [--api http://localhost:8080] [--base poland,...] [--min-points 3] [--write .env]
// Base regions: --base, else env or the --write file's VALHALLA_BASE_REGIONS, else poland.
// Only the public https://download.geofabrik.de/index-v1.json is fetched; ride data never leaves this machine.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const INDEX_URL = 'https://download.geofabrik.de/index-v1.json';
const INDEX_CACHE = join(tmpdir(), 'geofabrik-index-v1.json');
const DAY_MS = 24 * 3600 * 1000;
const GRID = 0.05;
const KEY = 'VALHALLA_TILE_URLS';

/** Ray casting; ring = [[lon, lat], ...]. */
export function inRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** GeoJSON Polygon / MultiPolygon; the first ring is the outline, the rest are holes. */
export function inGeometry(lon, lat, geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  return polygons.some(([outer, ...holes]) => inRing(lon, lat, outer) && !holes.some((h) => inRing(lon, lat, h)));
}

/** Geofabrik features → Map id → { id, parent, name, url, geometry, bbox, area }. */
export function buildIndex(features) {
  const index = new Map();
  for (const { properties: p, geometry } of features) {
    if (!geometry) continue;
    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    for (const poly of polygons) for (const [x, y] of poly[0]) {
      bbox[0] = Math.min(bbox[0], x); bbox[1] = Math.min(bbox[1], y);
      bbox[2] = Math.max(bbox[2], x); bbox[3] = Math.max(bbox[3], y);
    }
    index.set(p.id, { id: p.id, parent: p.parent, name: p.name, url: p.urls?.pbf, geometry, bbox, area: (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) });
  }
  return index;
}

const contains = (r, lon, lat) => lon >= r.bbox[0] && lat >= r.bbox[1] && lon <= r.bbox[2] && lat <= r.bbox[3] && inGeometry(lon, lat, r.geometry);

/** Segment endpoints deduplicated to a GRID° cell → [[lon, lat]]. */
export function samplePoints(segments) {
  const cells = new Map();
  for (const s of segments) for (const [lat, lon] of [[s.lat1, s.lon1], [s.lat2, s.lon2]]) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;
    cells.set(`${Math.floor(lon / GRID)},${Math.floor(lat / GRID)}`, [lon, lat]);
  }
  return [...cells.values()];
}

function ancestors(index, id) {
  const out = [];
  for (let p = index.get(id)?.parent; p && !out.includes(p); p = index.get(p)?.parent) out.push(p);
  return out;
}

/** Base regions + for each point outside them the smallest leaf region containing it (≥ minPoints points per region). */
export function chooseRegions(index, points, baseIds, minPoints) {
  for (const id of baseIds) if (!index.has(id)) throw new Error(`unknown Geofabrik region "${id}"`);
  const base = baseIds.map((id) => index.get(id));
  const regions = [...index.values()];
  const counts = new Map(baseIds.map((id) => [id, 0]));
  let uncovered = 0;
  for (const [lon, lat] of points) {
    const home = base.find((r) => contains(r, lon, lat));
    if (home) { counts.set(home.id, counts.get(home.id) + 1); continue; }
    const hits = regions.filter((r) => contains(r, lon, lat));
    const leaves = hits.filter((r) => !hits.some((o) => o.parent === r.id));
    const smallest = leaves.sort((a, b) => a.area - b.area)[0];
    if (!smallest) { uncovered++; continue; }
    counts.set(smallest.id, (counts.get(smallest.id) ?? 0) + 1);
  }
  const kept = [...counts].filter(([id, n]) => baseIds.includes(id) || n >= minPoints);
  const ids = new Set(kept.map(([id]) => id));
  const selected = kept
    .filter(([id]) => !ancestors(index, id).some((a) => ids.has(a)))
    .map(([id, points]) => ({ ...index.get(id), points, base: baseIds.includes(id) }))
    .sort((a, b) => b.base - a.base || b.points - a.points);
  const dropped = [...counts].filter(([id, n]) => !baseIds.includes(id) && n < minPoints).map(([id, points]) => ({ id, points }));
  return { selected, dropped, uncovered };
}

/** Replaces (or appends) the VALHALLA_TILE_URLS line; every other byte stays as it was. */
export function rewriteEnv(text, urls) {
  const line = `${KEY}="${urls.join(' ')}"`;
  const re = new RegExp(`^${KEY}=.*$`, 'm');
  if (re.test(text)) return text.replace(re, () => line);
  return text + (text && !text.endsWith('\n') ? '\n' : '') + line + '\n';
}

async function loadIndex() {
  if (existsSync(INDEX_CACHE) && Date.now() - statSync(INDEX_CACHE).mtimeMs < DAY_MS) return JSON.parse(readFileSync(INDEX_CACHE, 'utf8'));
  const res = await fetch(INDEX_URL);
  if (!res.ok) throw new Error(`${INDEX_URL}: HTTP ${res.status}`);
  const text = await res.text();
  writeFileSync(INDEX_CACHE, text);
  return JSON.parse(text);
}

function volumeName(envDir) {
  try {
    const found = execFileSync('docker', ['volume', 'ls', '--format', '{{.Name}}'], { encoding: 'utf8' }).split('\n').find((v) => v.endsWith('_valhalla_data'));
    if (found) return found;
  } catch { /* docker not reachable: fall back to the compose default name */ }
  return `${basename(envDir).toLowerCase().replace(/[^a-z0-9_-]/g, '')}_valhalla_data`;
}

async function main() {
  const { values: o } = parseArgs({
    options: {
      api: { type: 'string', default: 'http://localhost:8080' },
      base: { type: 'string' },
      'min-points': { type: 'string', default: '3' },
      write: { type: 'string' },
    },
  });
  const envText = o.write && existsSync(o.write) ? readFileSync(o.write, 'utf8') : '';
  const base = o.base ?? process.env.VALHALLA_BASE_REGIONS ?? envText.match(/^VALHALLA_BASE_REGIONS=["']?([^"'\r\n]*)/m)?.[1] ?? 'poland';
  const baseIds = base.split(',').map((s) => s.trim()).filter(Boolean);
  const minPoints = Number(o['min-points']);
  if (!Number.isInteger(minPoints) || minPoints < 1) throw new Error('--min-points must be a positive integer');

  const res = await fetch(`${o.api.replace(/\/$/, '')}/api/activities/heatmap?includeSegments=true`);
  if (!res.ok) throw new Error(`backend ${o.api}: HTTP ${res.status} (is the stack running?)`);
  const points = samplePoints((await res.json()).segments ?? []);
  if (!points.length) throw new Error('the heatmap has no segments yet — import rides first');

  const { selected, dropped, uncovered } = chooseRegions(buildIndex((await loadIndex()).features), points, baseIds, minPoints);
  console.log(`${points.length} sample points (${GRID}° grid)\n`);
  for (const r of selected) console.log(`${r.base ? 'base ' : 'extra'}  ${r.id.padEnd(28)} ${String(r.points).padStart(6)} pts  ${r.name}`);
  for (const r of dropped) console.log(`skip   ${r.id.padEnd(28)} ${String(r.points).padStart(6)} pts  (< --min-points ${minPoints})`);
  if (uncovered) console.log(`skip   ${uncovered} points outside every Geofabrik region`);
  const urls = selected.map((r) => r.url);
  console.log(`\n${KEY}="${urls.join(' ')}"`);

  if (o.write) {
    const path = resolve(o.write);
    writeFileSync(path, rewriteEnv(envText, urls));
    console.log(`\nWrote ${KEY} to ${path}. Tiles are built only once, so rebuild them (from ${dirname(path)}):`);
    console.log(`  docker compose rm -sf valhalla\n  docker volume rm ${volumeName(dirname(path))}\n  docker compose --profile maps up -d valhalla`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(`valhalla-regions: ${e.message}`); process.exit(1); });
}
