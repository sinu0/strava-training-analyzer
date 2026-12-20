// Facts builder: reads the live backend (GET only) and turns a day or a ride into the compact JSON a coach would use.
// Units are in the key names. Prototype of the 8.2 backend facts builder.

const DAY_MS = 86_400_000;
const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY_MS).toISOString().slice(0, 10);
const r = (v, d = 0) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
const median = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

// Thresholds for the pre-computed Polish judgements: the model only words them, it never compares numbers itself.
export const TSB_BANDS = [[5, 'świeżość'], [-10, 'równowaga'], [-25, 'zmęczenie'], [-Infinity, 'duże zmęczenie']]; // TSB >= 5 fresh, -10..5 balance, -25..-10 tired, < -25 very tired
export const RATIO_BAND = 0.2; // within ±20 % of the usual value = typical
export const MIN_DAY_FORM_CONFIDENCE_PCT = 50;
export const MAX_STATE_AGE_DAYS = 7; // training state / day form older than this relative to the case date is dropped
export const DECOUPLING_BANDS = [[5, 'dobra'], [10, 'umiarkowana'], [Infinity, 'słaba']]; // % drift: <= 5 good, 5-10 moderate, > 10 poor
export const UNEVEN_VI = 1.3; // decoupling is meaningless on uneven (VI > 1.3) or recovery (IF < 0.65) rides
export const RECOVERY_IF = 0.65;

export const tsbLabel = (tsb) => (tsb == null ? null : TSB_BANDS.find(([min]) => tsb >= min)[1]);
export const ratioLabel = (v, typical) => {
  if (v == null || !typical) return null;
  const ratio = v / typical;
  return ratio > 1 + RATIO_BAND ? 'wyższe niż zwykle' : ratio < 1 - RATIO_BAND ? 'niższe niż zwykle' : 'typowe';
};
export const decouplingLabel = (pct) => (pct == null ? null : DECOUPLING_BANDS.find(([max]) => pct <= max)[1]);
export const intensityLabel = (iff) => (iff == null ? null : iff < RECOVERY_IF ? 'lekka' : iff < 0.85 ? 'umiarkowana' : iff < 1 ? 'ciężka' : 'bardzo ciężka');

export function makeApi(base) {
  return async function get(path) {
    const res = await fetch(base + path, { signal: AbortSignal.timeout(60_000) });
    if (res.status === 204) return null;
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return res.json();
  };
}

/** Loads everything the facts need once: activity list, calendar (TSS, planned), states, day form, profile. */
export async function loadContext(get) {
  const activities = [];
  for (let page = 0, pages = 1; page < pages; page++) {
    const res = await get(`/api/v2/activities?size=100&page=${page}`); // the backend caps size at 100
    activities.push(...res.items);
    pages = res.totalPages;
  }
  const first = activities.at(-1).startedAt.slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const [calendar, states, form, profile] = await Promise.all([
    get(`/api/training/calendar?from=${first}&to=${today}`),
    get(`/api/v2/fitness/state?from=${first}&to=${today}`),
    get(`/api/v2/form/history?from=${first}&to=${today}`),
    get('/api/profile'),
  ]);

  // shortcut: CTL/ATL/TSB are computed here (EWMA 42/7 over calendar TSS) because /api/v2/analytics/load
  // returns nulls on this install; the 8.2 backend builder should read the stored daily metrics instead.
  const tssByDay = new Map(calendar.map((d) => [d.date, d.activities.reduce((s, a) => s + (a.tss ?? 0), 0)]));
  const load = new Map();
  let ctl = 0;
  let atl = 0;
  for (const d of calendar) {
    const tss = tssByDay.get(d.date);
    ctl += (tss - ctl) / 42;
    atl += (tss - atl) / 7;
    load.set(d.date, { ctl, atl }); // end of day
  }
  const tssByActivity = new Map(calendar.flatMap((d) => d.activities.map((a) => [a.id, a.tss])));
  return { activities, calendar, tssByDay, tssByActivity, load, states, formDays: form.days, profile };
}

const rides = (ctx) => ctx.activities.filter((a) => a.sportType === 'cycling');
const latestBefore = (list, date) => list.filter((x) => x.date < date).at(-1) ?? null;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);

/** Morning facts for a day: load up to yesterday, latest training state and day form, the planned workout. */
export function dayFacts(ctx, date) {
  const prev = addDays(date, -1);
  const end = ctx.load.get(prev);
  const window = (n) => Array.from({ length: n }, (_, i) => ctx.tssByDay.get(addDays(date, -1 - i)) ?? 0);
  const before = rides(ctx).filter((a) => a.startedAt.slice(0, 10) < date);
  const last = before[0];
  const lastDate = last?.startedAt.slice(0, 10);
  const latestState = latestBefore(ctx.states, date);
  const latestForm = latestBefore(ctx.formDays, date);
  const fresh = (x) => (x && daysBetween(x.date, date) <= MAX_STATE_AGE_DAYS ? x : null);
  const state = fresh(latestState);
  const form = fresh(latestForm)?.confidence * 100 >= MIN_DAY_FORM_CONFIDENCE_PCT ? latestForm : null;
  const planned = ctx.calendar.find((d) => d.date === date)?.sessions?.[0]?.planned;
  return {
    case_type: 'day',
    date,
    weekday: new Date(date).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }),
    load: {
      ctl: r(end?.ctl),
      atl: r(end?.atl),
      tsb: r(end ? end.ctl - end.atl : null),
      ocena_tsb: tsbLabel(end ? end.ctl - end.atl : null),
      tss_yesterday: r(window(1)[0]),
      tss_last_7d: r(window(7).reduce((s, x) => s + x, 0)),
      tss_weekly_avg_last_28d: r(window(28).reduce((s, x) => s + x, 0) / 4),
      ocena_obciazenia_7d: ratioLabel(window(7).reduce((s, x) => s + x, 0), window(28).reduce((s, x) => s + x, 0) / 4),
      rides_last_7d: before.filter((a) => daysBetween(a.startedAt.slice(0, 10), date) <= 7).length,
    },
    last_ride: last && {
      days_ago: daysBetween(lastDate, date),
      duration_min: r(last.movingTimeSec / 60),
      tss: r(ctx.tssByActivity.get(last.id)),
      primary_benefit: last.primaryBenefit ?? null,
    },
    training_state: state && {
      days_ago: daysBetween(state.date, date),
      state: state.state,
      cardiac_cost_bpm: state.cardiacCostBpm,
      form_pct: state.formPct,
      reasons: state.reasons,
    },
    day_form: form && {
      days_ago: daysBetween(form.date, date),
      form_class: form.formClass,
      form_index_pct: form.formIndexPct,
      trend_pct: form.trendPct ?? null,
      confidence_pct: r(form.confidence * 100),
    },
    planned_workout: planned
      ? { type: planned.plannedType, description: planned.plannedDescription, duration_min: planned.plannedDurationMin, tss: planned.plannedTss }
      : null,
  };
}

const metric = (detail, name) => detail.metrics.find((m) => m.name === name);
const num = (detail, name) => metric(detail, name)?.numericValue ?? null;
const minutes = (zones) => zones && Object.fromEntries(Object.entries(zones).map(([z, s]) => [z, r(s / 60)]));

/** Facts for one ride, compared with the median of the athlete's rides in the 60 days before it. */
export async function rideFacts(ctx, get, id) {
  const [d, cost, form] = await Promise.all([
    get(`/api/v2/activities/${id}`),
    get(`/api/v2/fitness/activities/${id}`),
    get(`/api/v2/form/activities/${id}`),
  ]);
  const date = d.startedAt.slice(0, 10);
  const te = d.trainingEffect ?? {};
  const zones = metric(d, 'time_in_zones')?.structuredValue ?? {};
  const peaks = metric(d, 'peak_efforts')?.structuredValue?.power ?? {};
  const prior = rides(ctx).filter((a) => {
    const gap = daysBetween(a.startedAt.slice(0, 10), date);
    return gap > 0 && gap <= 60;
  });
  const iff = d.deviceWatts ? num(d, 'intensity_factor') : null;
  const vi = d.deviceWatts ? num(d, 'variability_index') : null;
  const rawDec = num(d, 'aerobic_decoupling');
  const decoupling = rawDec == null || rawDec < 0 || vi > UNEVEN_VI || iff < RECOVERY_IF ? null : rawDec;
  const typical = {
    duration_min: median(prior.map((a) => a.movingTimeSec / 60)),
    tss: median(prior.map((a) => ctx.tssByActivity.get(a.id))),
  };
  const fc = form?.summary?.confidence;
  return {
    case_type: 'ride',
    date,
    indoor: !d.summaryPolyline,
    primary_benefit: te.primaryBenefit ?? null,
    duration_min: r(d.movingTimeSec / 60),
    distance_km: r(d.distanceM / 1000, 1),
    elevation_gain_m: r(d.elevationGainM),
    avg_speed_kmh: r(d.avgSpeedMs * 3.6, 1),
    tss: r(num(d, 'training_stress_score')),
    power: d.deviceWatts
      ? {
          avg_w: d.avgPowerW,
          np_w: r(num(d, 'normalized_power')),
          max_w: d.maxPowerW,
          intensity_factor: r(num(d, 'intensity_factor'), 2),
          variability_index: r(num(d, 'variability_index'), 2),
          ftp_w: te.details?.ftp ?? ctx.profile.ftpWatts,
          peak_5min_w: r(peaks['5min']),
          peak_20min_w: r(peaks['20min']),
        }
      : null,
    heart_rate: d.avgHeartrate
      ? { avg_bpm: d.avgHeartrate, max_bpm: d.maxHeartrate, lthr_bpm: te.details?.lthr ?? ctx.profile.lthrBpm }
      : null,
    hr_zone_min: minutes(zones.hrZoneSeconds),
    power_zone_min: d.deviceWatts ? minutes(zones.powerZoneSeconds) : null,
    aerobic_decoupling_pct: r(decoupling, 1),
    oceny: {
      tss_vs_typical: ratioLabel(num(d, 'training_stress_score'), typical.tss),
      duration_vs_typical: ratioLabel(d.movingTimeSec / 60, typical.duration_min),
      intensity: intensityLabel(iff),
      decoupling: decouplingLabel(decoupling),
    },
    power_fade_pct: r(num(d, 'power_fade'), 1),
    efficiency_factor: r(num(d, 'efficiency_factor'), 2),
    aerobic_te: te.aerobicTe ?? null,
    anaerobic_te: te.anaerobicTe ?? null,
    recovery_time_h: te.recoveryTimeHours ?? null,
    cardiac_cost_residual_bpm: cost?.residualBpm ?? null,
    day_form: form?.summary && !(fc != null && fc * 100 < MIN_DAY_FORM_CONFIDENCE_PCT) ? { form_class: form.summary.formClass, form_index_pct: form.summary.formIndexPct } : null,
    typical_last_60d: {
      rides: prior.length,
      duration_min: r(median(prior.map((a) => a.movingTimeSec / 60))),
      distance_km: r(median(prior.map((a) => a.distanceM / 1000)), 1),
      tss: r(median(prior.map((a) => ctx.tssByActivity.get(a.id)))),
      avg_power_w: r(median(prior.filter((a) => a.deviceWatts).map((a) => a.avgPowerW))),
      avg_hr_bpm: r(median(prior.map((a) => a.avgHeartrate))),
    },
  };
}

/**
 * Picks 10 varied days and 10 varied rides from the last 6 months of data. Each rule takes the best
 * candidate not picked yet; a rule with no candidate is skipped.
 */
export async function selectCases(ctx, get) {
  const all = rides(ctx);
  const lastDate = all[0].startedAt.slice(0, 10);
  const start = addDays(lastDate, -183);
  const inWindow = all.filter((a) => a.startedAt.slice(0, 10) >= start);

  // rides: details once, then rules
  const details = [];
  for (const a of inWindow) details.push({ a, d: await get(`/api/v2/activities/${a.id}`) });
  const info = details.map(({ a, d }) => {
    const pz = metric(d, 'time_in_zones')?.structuredValue?.powerZoneSeconds ?? {};
    const total = Object.values(pz).reduce((s, x) => s + x, 0) || 1;
    return {
      id: a.id,
      date: a.startedAt.slice(0, 10),
      min: a.movingTimeSec / 60,
      benefit: a.primaryBenefit,
      indoor: !a.summaryPolyline,
      tss: num(d, 'training_stress_score') ?? 0,
      hardShare: ((pz.Z5 ?? 0) + (pz.Z6 ?? 0) + (pz.Z7 ?? 0)) / total,
      decoupling: num(d, 'aerobic_decoupling') ?? 0,
      vi: d.deviceWatts ? num(d, 'variability_index') : null,
    };
  });
  const hrOnly = all.find((a) => !a.deviceWatts && a.avgHeartrate);
  const picked = new Set();
  const rideCases = [];
  const pick = (kind, list, score) => {
    const best = list.filter((x) => !picked.has(x.id)).sort((x, y) => score(y) - score(x))[0];
    if (!best) return;
    picked.add(best.id);
    rideCases.push({ id: `ride-${rideCases.length + 1}`, type: 'ride', kind, activityId: best.id });
  };
  const recent = (x) => Date.parse(x.date);
  pick('long endurance', info.filter((x) => x.benefit === 'ENDURANCE'), (x) => x.min);
  pick('intervals', info, (x) => x.hardShare);
  pick('indoor', info.filter((x) => x.indoor), recent);
  if (hrOnly) pick('HR only (no power meter)', [{ id: hrOnly.id, date: hrOnly.startedAt.slice(0, 10) }], recent);
  pick('outdoor recovery', info.filter((x) => x.benefit === 'RECOVERY' && !x.indoor), recent);
  pick('highest TSS', info, (x) => x.tss);
  pick('tempo', info.filter((x) => x.benefit === 'TEMPO'), recent);
  pick('high decoupling (steady, >= 60 min)', info.filter((x) => x.min >= 60 && x.vi != null && x.vi <= 1.15), (x) => x.decoupling);
  pick('threshold', info.filter((x) => x.benefit === 'THRESHOLD'), recent);
  pick('short ride (>= 20 min)', info.filter((x) => x.min >= 20), (x) => -x.min);

  // days: morning state for every date in the window up to the day after the last ride
  const dates = [];
  for (let d = addDays(start, 1); d <= addDays(lastDate, 1); d = addDays(d, 1)) dates.push(d);
  const days = dates.map((date) => {
    const f = dayFacts(ctx, date);
    return { id: date, date, tsb: f.load.tsb, yesterday: f.load.tss_yesterday, sinceRide: f.last_ride?.days_ago ?? 99, f };
  });
  const tsbs = days.map((x) => x.tsb).sort((a, b) => a - b);
  const medianTsb = tsbs[Math.floor(tsbs.length / 2)];
  const formSorted = ctx.formDays.filter((x) => x.date >= start).sort((a, b) => a.formIndexPct - b.formIndexPct);
  const goodForm = new Set([addDays(formSorted.at(-1).date, 1)]);
  const badForm = new Set([addDays(formSorted[0].date, 1)]);
  const acute = new Set(ctx.states.filter((s) => s.state === 'ACUTE_FATIGUE').map((s) => addDays(s.date, 1)));
  const plannedDays = ctx.calendar
    .filter((d) => d.sessions?.length && d.date >= start && d.date <= addDays(lastDate, 30))
    .map((d) => ({ id: d.date, date: d.date }));

  const dayCases = [];
  const pickDay = (kind, list, score) => {
    const best = list.filter((x) => !picked.has(x.id)).sort((x, y) => score(y) - score(x))[0];
    if (!best) return;
    picked.add(best.id);
    dayCases.push({ id: `day-${dayCases.length + 1}`, type: 'day', kind, date: best.date });
  };
  pickDay('fresh (highest TSB)', days.filter((x) => x.sinceRide <= 7), (x) => x.tsb);
  pickDay('fatigued (lowest TSB)', days, (x) => -x.tsb);
  pickDay('after a hard day', days, (x) => x.yesterday);
  pickDay('after 2+ rest days', days.filter((x) => x.sinceRide >= 3 && x.sinceRide <= 5), recent);
  pickDay('after a long break', days, (x) => x.sinceRide);
  pickDay('planned workout', plannedDays, recent);
  pickDay('after acute-fatigue state', days.filter((x) => acute.has(x.date)), recent);
  pickDay('after best day form', days.filter((x) => goodForm.has(x.date)), recent);
  pickDay('after worst day form', days.filter((x) => badForm.has(x.date)), recent);
  const gap = Math.min(...days.map((x) => Math.abs(x.tsb - medianTsb)));
  pickDay('ordinary day (median TSB)', days.filter((x) => Math.abs(x.tsb - medianTsb) === gap), recent);
  return [...dayCases, ...rideCases];
}
