// Facts in the words of the app (backend `ai/application/{DayFacts,RideFacts}`) and the output schema.
import { readFileSync } from 'node:fs';

export const SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    points: { type: 'array', items: { type: 'string' } }, // hosted APIs reject minItems/maxItems; the prompt asks for 2-4
  },
  required: ['summary', 'points'],
  additionalProperties: false,
};

// Polish labels for every facts key: the model never sees snake_case keys.
export const LABELS = {
  date: 'Data', weekday: 'Dzień tygodnia',
  load: 'Obciążenie', ctl: 'Kondycja (CTL)', atl: 'Zmęczenie (ATL)', tsb: 'Świeżość (TSB)', ocena_tsb: 'Ocena świeżości (TSB)',
  tss_yesterday: 'TSS wczoraj', tss_last_7d: 'TSS z ostatnich 7 dni', tss_weekly_avg_last_28d: 'Średni tygodniowy TSS z 28 dni',
  ocena_obciazenia_7d: 'Ocena obciążenia z 7 dni względem zwykłego tygodnia', rides_last_7d: 'Liczba przejazdów w ostatnich 7 dniach',
  last_ride: 'Ostatni przejazd', days_ago: 'Ile dni temu', duration_min: 'Czas (min)', tss: 'TSS', primary_benefit: 'Główny efekt treningu',
  training_state: 'Stan treningowy', state: 'Stan', cardiac_cost_bpm: 'Koszt sercowy (uderzenia/min ponad oczekiwane dla tej mocy)',
  form_pct: 'Forma moc/tętno vs baza (%)', reasons: 'Powody',
  day_form: 'Forma dnia (prędkość na znanych odcinkach)', form_class: 'Ocena formy', form_index_pct: 'Indeks formy (%)', trend_pct: 'Trend formy (%)', confidence_pct: 'Pewność (%)',
  planned_workout: 'Zaplanowany trening', type: 'Typ', description: 'Opis',
  indoor: 'Trening w pomieszczeniu', distance_km: 'Dystans (km)', elevation_gain_m: 'Przewyższenie (m)', avg_speed_kmh: 'Średnia prędkość (km/h)',
  power: 'Moc', avg_w: 'Średnia moc (W)', np_w: 'Moc znormalizowana NP (W)', max_w: 'Moc maksymalna (W)', intensity_factor: 'Współczynnik intensywności IF',
  variability_index: 'Współczynnik zmienności VI', ftp_w: 'FTP (W)', peak_5min_w: 'Najlepsze 5 min (W)', peak_20min_w: 'Najlepsze 20 min (W)',
  heart_rate: 'Tętno', avg_bpm: 'Średnie tętno (bpm)', max_bpm: 'Maksymalne tętno (bpm)', lthr_bpm: 'Próg tętna LTHR (bpm)',
  hr_zone_min: 'Minuty w strefach tętna', power_zone_min: 'Minuty w strefach mocy',
  aerobic_decoupling_pct: 'Rozjazd tętna i mocy (%)', power_fade_pct: 'Spadek mocy pod koniec (%)', efficiency_factor: 'Współczynnik efektywności',
  aerobic_te: 'Efekt tlenowy (0-5)', anaerobic_te: 'Efekt beztlenowy (0-5)', recovery_time_h: 'Sugerowany czas regeneracji (h)', cardiac_cost_residual_bpm: 'Koszt sercowy tej jazdy (bpm)',
  oceny: 'Gotowe oceny', tss_vs_typical: 'Ocena TSS względem typowych jazd', duration_vs_typical: 'Ocena czasu względem typowych jazd', intensity: 'Ocena intensywności (IF)', decoupling: 'Ocena wytrzymałości tlenowej (z rozjazdu tętna i mocy)',
  typical_last_60d: 'Typowe jazdy z ostatnich 60 dni (mediany)', rides: 'Liczba jazd', avg_power_w: 'Średnia moc (W)', avg_hr_bpm: 'Średnie tętno (bpm)',
};

// The app's codes and the wording of older saved cases → what the app writes now.
const WORDS = {
  RECOVERY: 'regeneracja', ENDURANCE: 'wytrzymałość', TEMPO: 'tempo', SWEET_SPOT: 'sweet spot (tuż pod progiem)', THRESHOLD: 'próg',
  VO2MAX: 'VO2max', ANAEROBIC: 'wysiłek beztlenowy', SPRINT: 'sprint',
  NEUTRAL: 'neutralny', ACUTE_FATIGUE: 'ostre zmęczenie', FORM_UP: 'forma rośnie', FORM_DOWN: 'forma spada',
  GOOD: 'dobra', NORMAL: 'normalna', BAD: 'słaba',
  'wyższe niż zwykle': 'więcej niż zwykle', 'niższe niż zwykle': 'mniej niż zwykle', typowe: 'tyle co zwykle',
  Monday: 'poniedziałek', Tuesday: 'wtorek', Wednesday: 'środa', Thursday: 'czwartek', Friday: 'piątek', Saturday: 'sobota', Sunday: 'niedziela',
};
const word = (value) => {
  if (typeof value === 'string' && /^[A-Z_]{3,}$/.test(value) && !WORDS[value]) throw new Error(`no Polish word for code "${value}"`);
  return WORDS[value] ?? value;
};

const label = (key) => {
  if (LABELS[key]) return LABELS[key];
  if (/^Z\d$/.test(key)) return key; // zone names
  throw new Error(`no Polish label for facts key "${key}"`);
};

// Facts whose absence matters: without the word the model invents a plan.
const NONE = { planned_workout: 'brak' };

/** Renders facts as indented "Label: value" lines; null values (except NONE) and case_type are skipped. */
export function renderFacts(facts, indent = '') {
  return Object.entries(facts)
    .map(([k, v]) => [k, v ?? NONE[k]])
    .filter(([k, v]) => v != null && v.length !== 0 && k !== 'case_type')
    .map(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? `${indent}${label(k)}:\n${renderFacts(v, indent + '  ')}`
        : `${indent}${label(k)}: ${Array.isArray(v) ? v.map(word).join(', ') : typeof v === 'boolean' ? (v ? 'tak' : 'nie') : word(v)}`,
    )
    .join('\n');
}

// The app's own instructions, so a run tests exactly what the app sends.
const instructions = (name) => readFileSync(new URL(`../../backend/src/main/resources/ai/${name}.txt`, import.meta.url), 'utf8');

export function messages(facts) {
  return [
    { role: 'system', content: `${instructions('common')}\n${instructions(facts.case_type)}` },
    { role: 'user', content: `DANE:\n${renderFacts(facts)}` },
  ];
}
