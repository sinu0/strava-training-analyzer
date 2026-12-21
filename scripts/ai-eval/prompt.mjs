// Prompt and output schema for the day explanation and the ride comment (8.2 prototype).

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
  day_form: 'Forma dnia (prędkość na znanych odcinkach)', form_class: 'Klasa formy', form_index_pct: 'Indeks formy (%)', trend_pct: 'Trend formy (%)', confidence_pct: 'Pewność (%)',
  planned_workout: 'Zaplanowany trening', type: 'Typ', description: 'Opis',
  indoor: 'Trening w pomieszczeniu', distance_km: 'Dystans (km)', elevation_gain_m: 'Przewyższenie (m)', avg_speed_kmh: 'Średnia prędkość (km/h)',
  power: 'Moc', avg_w: 'Średnia moc (W)', np_w: 'Moc znormalizowana NP (W)', max_w: 'Moc maksymalna (W)', intensity_factor: 'Współczynnik intensywności IF',
  variability_index: 'Współczynnik zmienności VI', ftp_w: 'FTP (W)', peak_5min_w: 'Najlepsze 5 min (W)', peak_20min_w: 'Najlepsze 20 min (W)',
  heart_rate: 'Tętno', avg_bpm: 'Średnie tętno (bpm)', max_bpm: 'Maksymalne tętno (bpm)', lthr_bpm: 'Próg tętna LTHR (bpm)',
  hr_zone_min: 'Minuty w strefach tętna', power_zone_min: 'Minuty w strefach mocy',
  aerobic_decoupling_pct: 'Rozjazd tętna i mocy (%)', power_fade_pct: 'Spadek mocy pod koniec (%)', efficiency_factor: 'Współczynnik efektywności',
  aerobic_te: 'Efekt tlenowy (0-5)', anaerobic_te: 'Efekt beztlenowy (0-5)', recovery_time_h: 'Sugerowany czas regeneracji (h)', cardiac_cost_residual_bpm: 'Koszt sercowy tej jazdy (bpm)',
  oceny: 'Gotowe oceny', tss_vs_typical: 'Ocena TSS względem typowych jazd', duration_vs_typical: 'Ocena czasu względem typowych jazd', intensity: 'Ocena intensywności (IF)', decoupling: 'Ocena rozjazdu tętna i mocy',
  typical_last_60d: 'Typowe jazdy z ostatnich 60 dni (mediany)', rides: 'Liczba jazd', avg_power_w: 'Średnia moc (W)', avg_hr_bpm: 'Średnie tętno (bpm)',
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
    .filter(([k, v]) => v != null && k !== 'case_type')
    .map(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? `${indent}${label(k)}:\n${renderFacts(v, indent + '  ')}`
        : `${indent}${label(k)}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'tak' : 'nie') : v}`,
    )
    .join('\n');
}

const GLOSSARY = `Znaczenie danych:
- Świeżość (TSB) = Kondycja (CTL) - Zmęczenie (ATL); ujemna = zmęczenie, dodatnia = świeżość.
- Pozycje zaczynające się od "Ocena" to gotowe wnioski policzone w kodzie. Użyj dokładnie tych słów i nigdy ich nie odwracaj ani nie łagodź (np. ocena "zmęczenie" nie oznacza dobrej formy; "niższe niż zwykle" nie oznacza wyższe).
- "Ile dni temu" = ile dni przed tym dniem zmierzono wartość (starsze mniej ważne).
- Koszt sercowy: tętno ponad (+) lub poniżej (-) oczekiwanego dla tej samej mocy (dodatni = gorzej). Forma dnia: dodatni indeks = szybciej niż zwykle.
- IF = NP / FTP; VI = NP / średnia moc (wysokie = nierówna jazda, interwały); rozjazd tętna i mocy = dryf tętna względem mocy w drugiej połowie; efektywność = NP / średnie tętno.
- Spadek mocy pod koniec: bliski zera = równa jazda, duży dodatni = słabnięcie (albo celowo spokojny powrót), ujemny = moc pod koniec rosła. To coś innego niż rozjazd tętna i mocy.
- "Zaplanowany trening: brak" = na ten dzień nic nie zaplanowano; nie pisz wtedy o planie.
- Typowe jazdy = mediany jazd z ostatnich 60 dni.`;

const RULES = `Zasady:
- Pisz wyłącznie po polsku, prosto i konkretnie, jak trener do zawodnika (zwracaj się "Ty"). Używaj tylko liter polskiego alfabetu łacińskiego.
- Używaj tylko liczb z danych, w podanej lub zaokrąglonej postaci. Nie licz nowych liczb (sum, różnic, proporcji) i nie zgaduj brakujących wartości.
- Pomijaj brakujące dane. Nie wypisuj nazw pól ani angielskich nazw kluczy, a kody (np. THRESHOLD, FORM_DOWN) opisuj polskimi słowami; możesz użyć skrótów TSB, TSS, IF, NP.
- Żadnych twierdzeń medycznych, diagnoz ani porad o chorobie czy lekach.
- "summary": 1-2 zdania. "points": 2-4 krótkie punkty (do ok. 20 słów), każdy z jedną obserwacją i jej znaczeniem.
- Odpowiedz tylko JSON-em: {"summary": string, "points": [string]}.`;

// Example answers use made-up numbers on purpose.
const EXAMPLE = {
  day: `Przykład odpowiedzi (liczby zmyślone, inny dzień):
{"summary":"Jesteś zmęczony po twardym tygodniu: Świeżość (TSB) wynosi -18, więc dziś lepszy będzie spokojny trening.","points":["TSS z ostatnich 7 dni jest wyższe niż zwykle, to główny powód zmęczenia.","Ostatni przejazd miał 140 TSS i był dwa dni temu.","Dziś wybierz spokojną jazdę w strefie 2 albo odpoczynek."]}`,
  ride: `Przykład odpowiedzi (liczby zmyślone, inna jazda):
{"summary":"Spokojna, długa jazda wytrzymałościowa: 150 min, TSS 95, czyli wyższe niż zwykle.","points":["Intensywność umiarkowana (IF 0,72), moc równa (VI 1,04).","Rozjazd tętna i mocy 3,1 % jest dobry: wytrzymałość tlenowa trzyma się na tym dystansie.","Wniosek: kolejny dzień lżejszy, żeby oddać zmęczenie z dłuższej jazdy."]}`,
};

const TASK = {
  day: `Task: explain the athlete's day in the morning, before training: why the form/readiness is what it is (load, fatigue, recent rides, training state, day form) and what that means for training today. If a workout is planned, say whether it fits the current state. A long gap since the last ride is a break: say so.`,
  ride: `Task: comment on a finished ride: what kind of session it was, how hard compared with the athlete's typical rides, what heart rate, decoupling and power show about aerobic fitness and pacing, and one takeaway. If power is null, the ride has heart rate only: do not talk about watts.`,
};

export function messages(facts) {
  return [
    { role: 'system', content: `You are a cycling coach in a training app.\n\n${TASK[facts.case_type]}\n\n${GLOSSARY}\n\n${RULES}\n\n${EXAMPLE[facts.case_type]}` },
    { role: 'user', content: `DANE:\n${renderFacts(facts)}` },
  ];
}
