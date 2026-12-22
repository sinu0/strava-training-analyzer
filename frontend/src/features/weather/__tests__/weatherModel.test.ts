import { describe, expect, it } from 'vitest';

import { weatherMessages } from '@/features/weather/messages';
import { buildWeatherModel } from '@/features/weather/weatherModel';
import { weatherGradient } from '@/storybook/fixtures/weatherScreens';

const t = weatherMessages.t;
const selected = { lat: 50.0614, lon: 19.9366, label: 'Kraków' };

describe('buildWeatherModel', () => {
  it('maps the point forecast: decision, current figures, ride hours with the best window, the week', () => {
    const point = weatherGradient();
    const model = buildWeatherModel({ point, active: weatherGradient(), selected, today: point.days[0]!.date, t });

    expect(model.eyebrow).toBe('Pogoda · Kraków');
    expect(model.current).toMatchObject({ temperature: '9°', score: 74, code: 2 });
    expect(model.current?.figures.map((f) => `${f.value} ${f.unit}`)).toEqual(['12 km/h', '0 mm']);
    expect(model.decision?.title).toBe('Najlepsze okno 10:00–14:00');
    expect(model.decision?.body).toMatch(/^Jutro najlepiej 10:00–14:00/);
    // 05:00–22:00 only, best window 10–13
    expect(model.hours?.map((h) => h.hour)).toEqual(Array.from({ length: 18 }, (_, i) => String(i + 5).padStart(2, '0')));
    expect(model.hours?.filter((h) => h.best).map((h) => h.hour)).toEqual(['10', '11', '12', '13']);
    expect(model.week).toHaveLength(7);
    expect(model.week?.[0]?.label).toBe('Dziś');
    expect(model.week?.[0]?.window).toBe('10:00–14:00');
    expect(model.pointLine).toMatch(/^Kraków · 50\.0614, 19\.9366 · /);
  });

  it('starts the hours with the current one', () => {
    const point = weatherGradient();
    const hours = (fromHour: number) => buildWeatherModel({ point, selected, today: point.days[0]!.date, fromHour, t }).hours?.map((h) => h.hour);

    expect(hours(19)).toEqual(['19', '20', '21', '22']);
    expect(hours(23)).toHaveLength(18);
  });

  it('keeps the loading parts empty before the point forecast arrives', () => {
    const model = buildWeatherModel({ selected, today: '2026-11-11', t });

    expect(model.eyebrow).toBe('Pogoda · Kraków');
    expect(model.lead).toBe(t('page.subtitle'));
    expect(model.current).toBeNull();
    expect(model.decision).toBeNull();
    expect(model.hours).toBeNull();
    expect(model.week).toBeNull();
    expect(model.pointLine).toBe('Kraków · 50.0614, 19.9366');
  });

  it('says tomorrow\'s window without a score when the backend could not score it', () => {
    const point = weatherGradient();
    point.days[1] = { ...point.days[1]!, bestWindowScore: null };
    const model = buildWeatherModel({ point, selected, today: point.days[0]!.date, t });

    expect(model.decision?.body).toBe('Jutro najlepiej 10:00–14:00.');
  });
});
