import BoltIcon from '@mui/icons-material/Bolt';
import '@testing-library/jest-dom/vitest';
import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { createAppTheme, getThemeTokens, type AppColorMode } from '@/theme/theme';
import {
  CalendarDay, ChartFrame, ChartTooltipCard, CheckInScale, ColorRamp, CompareChart, DataTable, DayDot, Delta, DotMatrixChart, DotMatrixRow, EmptyValue, FilterSelect, HeroCard, HourTile, IconRail, KeyNumbersBand, LegendDot, LegendStat, MapFrame, MapOverlay, MediaCaption, Metric, PageDots, PageHeader, Panel, PhotoTile, PlayerReadout, PlayerStep, PowerProfileThumb, ProfileBand, ProgressTrack, RankTrophy, ReadinessGauge, RoundAction, SearchField, SectionNav, SegmentedTabs, SelectableCard, StepList, StepProgress, StoryProgress, StorySlide, ToggleGroup, TrendChart,
  WorkoutTile, ZoneBars, Sparkline, StatRow, StatusList,
  StatusItem, StatusPill, StatusRow, Surface, Widget, WidgetGrid, WidgetCell,
} from '@/ui';

function renderIn(mode: AppColorMode, ui: React.ReactElement) {
  return render(<ThemeProvider theme={createAppTheme(mode)}>{ui}</ThemeProvider>);
}

describe.each<AppColorMode>(['light', 'dark'])('@/ui in %s mode', (mode) => {
  it('Widget renders header, icon bubble and body as a named section', () => {
    renderIn(mode, (
      <Widget title="Obciążenie" subtitle="7/42 dni" icon={<BoltIcon />} action={<StatusPill label="87%" tone="primary" variant="solid" dot />}>
        <Metric label="CTL" value="31.6" />
      </Widget>
    ));
    expect(screen.getByRole('heading', { level: 2, name: 'Obciążenie' })).toBeInTheDocument();
    expect(screen.getByText('7/42 dni')).toBeInTheDocument();
    expect(screen.getByText('87%')).toBeInTheDocument();
    expect(screen.getByText('31.6')).toBeInTheDocument();
  });

  it('Metric shows value, unit and label in every variant', () => {
    renderIn(mode, (
      <>
        <Metric variant="hero" label="Spalone" value="2.780" unit="kcal" />
        <Metric variant="stat" label="Dystans" value="57.5" unit="km" />
        <Metric variant="readout" label="Tętno" value="142" unit="bpm" tone="error" />
      </>
    ));
    expect(screen.getByText('2.780')).toBeInTheDocument();
    expect(screen.getByText('kcal')).toBeInTheDocument();
    expect(screen.getByText('Dystans')).toBeInTheDocument();
    expect(screen.getByText('142')).toHaveStyle({ color: getThemeTokens(mode).action.error });
  });

  it('ProgressTrack exposes an accessible progress value and clamps it', () => {
    renderIn(mode, <ProgressTrack value={140} ariaLabel="Postęp kroku" label="Krok" valueLabel="14:49" />);
    const bar = screen.getByRole('progressbar', { name: 'Postęp kroku' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByText('14:49')).toBeInTheDocument();
  });

  it('ProgressTrack marker mode is an image with a scale', () => {
    renderIn(mode, <ProgressTrack mode="marker" value={40} ariaLabel="Forma -6" scale={['Zmęczenie', 'Świeżość']} />);
    expect(screen.getByRole('img', { name: 'Forma -6' })).toBeInTheDocument();
    expect(screen.getByText('Świeżość')).toBeInTheDocument();
  });

  it('DotMatrix row fills dots proportionally and chart is described for assistive tech', () => {
    const { container } = renderIn(mode, <DotMatrixRow label="CTL" valueLabel="31.6" filled={9} total={12} color="#16A6C8" />);
    expect(container.querySelectorAll('[class*="MuiBox-root"]').length).toBeGreaterThan(12);
    renderIn(mode, (
      <DotMatrixChart
        ariaLabel="Obciążenie godzinowe"
        color="#16A6C8"
        columns={[{ id: 'a', value: 1 }, { id: 'b', value: 4 }, { id: 'c', value: 2 }]}
        axis={['00:00', '12:00', '21:00']}
      />
    ));
    expect(screen.getByRole('img', { name: 'Obciążenie godzinowe' })).toBeInTheDocument();
    expect(screen.getByText('21:00')).toBeInTheDocument();
  });

  it('Sparkline renders an svg path for two or more points', () => {
    const { container } = renderIn(mode, <Sparkline values={[1, 3, 2, 5]} ariaLabel="Trend mocy" />);
    expect(screen.getByRole('img', { name: 'Trend mocy' })).toBeInTheDocument();
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M/);
  });

  it('HeroCard overlays title, glass figures and a round action', () => {
    const onClick = vi.fn();
    renderIn(mode, (
      <HeroCard
        image={{ src: '/hero.webp', alt: 'Kolarz' }}
        eyebrow="Rekomendacja dnia"
        title="Threshold"
        caption="Dzisiaj"
        stat={{ label: 'Czas sesji', value: '90', unit: 'min' }}
        metrics={[{ id: 'tss', label: 'Cel', value: '84 TSS' }]}
        action={{ label: 'Otwórz plan', onClick }}
      />
    ));
    expect(screen.getByRole('heading', { name: 'Threshold' })).toBeInTheDocument();
    expect(screen.getByText('Rekomendacja dnia')).toBeInTheDocument();
    expect(screen.getByText('84 TSS')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Otwórz plan' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('ChartFrame switches between loading, error, empty and content', () => {
    const { rerender } = renderIn(mode, <ChartFrame title="Moc" loading>chart</ChartFrame>);
    expect(screen.getByText('Ładowanie wykresu…')).toBeInTheDocument();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><ChartFrame title="Moc" error="Błąd API">chart</ChartFrame></ThemeProvider>);
    expect(screen.getByText('Błąd API')).toBeInTheDocument();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><ChartFrame title="Moc" empty emptyTitle="Brak mocy">chart</ChartFrame></ThemeProvider>);
    expect(screen.getByText('Brak mocy')).toBeInTheDocument();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><ChartFrame title="Moc">chart</ChartFrame></ThemeProvider>);
    expect(screen.getByText('chart')).toBeInTheDocument();
  });

  it('page, grid, stat row, legend, pill and round action compose without errors', () => {
    renderIn(mode, (
      <Surface variant="muted">
        <PageHeader title="Dzisiaj" description="Rekomendacja dnia" meta={<StatusPill label="Dane aktualne" tone="success" variant="outline" />} />
        <WidgetGrid>
          <WidgetCell span={8}><LegendStat label="Jazda" value="386" unit="kcal" color="#FC4C02" /></WidgetCell>
          <WidgetCell span={4}><StatRow items={[{ id: 'km', icon: <BoltIcon />, value: '63.71', unit: 'km' }]} /></WidgetCell>
        </WidgetGrid>
        <RoundAction aria-label="Start" variant="accent" />
        <RoundAction aria-label="Więcej" variant="outline" size="md" />
      </Surface>
    ));
    const title = screen.getByRole('heading', { level: 1, name: 'Dzisiaj' });
    expect(getComputedStyle(title).fontStyle).toBe('italic');
    expect(screen.getByRole('button', { name: 'Więcej' })).toBeInTheDocument();
    expect(screen.getByText('63.71')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });
  it('ReadinessGauge shows the value or the calm empty label', () => {
    const { rerender } = renderIn(mode, <ReadinessGauge value={78} label="Gotowość" emptyLabel="Brak oceny" />);
    expect(screen.getByText('78%')).toBeInTheDocument();
    expect(screen.getByText('Gotowość')).toBeInTheDocument();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><ReadinessGauge value={null} label="Gotowość" emptyLabel="Brak oceny" /></ThemeProvider>);
    expect(screen.getByText('Brak oceny')).toBeInTheDocument();
    expect(screen.queryByText('78%')).not.toBeInTheDocument();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><ReadinessGauge value={74} label="Ocena" emptyLabel="Brak oceny" unit="" /></ThemeProvider>);
    expect(screen.getByText('74')).toBeInTheDocument();
  });

  it('ProfileBand draws a path and survives a single point', () => {
    const { container, rerender } = renderIn(mode, <ProfileBand values={[3, 5, 4, 8]} ariaLabel="Trend formy" />);
    expect(screen.getByRole('img', { name: 'Trend formy' })).toBeInTheDocument();
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M/);
    rerender(<ThemeProvider theme={createAppTheme(mode)}><ProfileBand values={[3]} /></ThemeProvider>);
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(/^M/);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('StatusList renders list items and a row with `to` is a link', () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={createAppTheme(mode)}>
          <StatusList ariaLabel="Stan">
            <StatusRow label="CTL"><EmptyValue label="Brak danych" /></StatusRow>
            <StatusRow label="Morning Ride" description="34,4 km" to="/activities/1" />
          </StatusList>
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Morning Ride/ })).toHaveAttribute('href', '/activities/1');
  });

  it('Panel is a section named by its title at the requested heading level, with header action and body', () => {
    renderIn(mode, (
      <Panel variant="inset" headingComponent="h3" title="Stan treningowy" description="Obciążenie i forma." icon={<BoltIcon />} action={<button type="button">Szczegóły</button>}>
        <p>CTL 73</p>
      </Panel>
    ));
    const section = screen.getByRole('region', { name: 'Stan treningowy' });
    expect(section).toContainElement(screen.getByRole('heading', { level: 3, name: 'Stan treningowy' }));
    expect(section).toHaveTextContent('Obciążenie i forma.');
    expect(screen.getByRole('button', { name: 'Szczegóły' })).toBeInTheDocument();
    expect(screen.getByText('CTL 73')).toBeInTheDocument();
  });

  it('Panel without a title is a plain box, not a landmark', () => {
    renderIn(mode, <Panel variant="band"><span>34,4 km</span></Panel>);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.getByText('34,4 km')).toBeInTheDocument();
  });

  it('StatusList cards: each row is a framed link with its status', () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={createAppTheme(mode)}>
          <StatusList variant="cards" ariaLabel="Przejazdy">
            <StatusRow icon={<BoltIcon />} label="Morning Ride" description="10.11.2026 • 34,4 km" to="/activities/1">
              <StatusPill tone="success" label="Wykonany" />
            </StatusRow>
          </StatusList>
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('list', { name: 'Przejazdy' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Morning Ride.*Wykonany/ })).toHaveAttribute('href', '/activities/1');
  });

  it('SearchField is a named search box that reports typing and Enter', () => {
    const onChange = vi.fn();
    const onSubmit = vi.fn();
    renderIn(mode, <SearchField value="tempo" onChange={onChange} onSubmit={onSubmit} placeholder="Szukaj aktywności" />);
    const box = screen.getByRole('searchbox', { name: 'Szukaj aktywności' });
    fireEvent.change(box, { target: { value: 'tempo 2' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('tempo 2');
    expect(onSubmit).toHaveBeenCalledWith('tempo');
  });

  it('FilterSelect is a named combobox that reports the picked option', () => {
    const onChange = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderIn(mode, <FilterSelect ariaLabel="Okres" value="6w" onChange={onChange}
      options={[{ value: '4w', label: 'Ostatnie 4 tygodnie' }, { value: '6w', label: 'Ostatnie 6 tygodni' }]} />);
    const combo = screen.getByRole('combobox', { name: 'Okres' });
    expect(combo).toHaveTextContent('Ostatnie 6 tygodni');
    fireEvent.mouseDown(combo);
    fireEvent.click(screen.getByRole('option', { name: 'Ostatnie 4 tygodnie' }));
    expect(onChange).toHaveBeenCalledWith('4w');
    expect(consoleError.mock.calls.flat().join(' ')).not.toMatch('notched');
    consoleError.mockRestore();
  });

  it('KeyNumbersBand lists each figure as a term and its value', () => {
    renderIn(mode, <KeyNumbersBand ariaLabel="Liczby" items={[{ key: 'd', label: 'Dystans', value: '34,4 km' }, { key: 'p', label: 'Moc śr.', value: '150 W', tone: 'primary' }]} />);
    expect(screen.getByText('Dystans').tagName).toBe('DT');
    expect(screen.getByText('150 W').tagName).toBe('DD');
  });

  it('DataTable renders headers, cells and marks the highlighted row', () => {
    const { container } = renderIn(mode, (
      <DataTable ariaLabel="Przejazdy" columns={[{ key: 'date', label: 'Data' }, { key: 'result', label: 'Wynik', align: 'right' }]}
        rows={[{ id: 'a', highlight: true, cells: { date: '10.11.2026', result: <Delta tone="success">100 %</Delta> } }, { id: 'b', cells: { date: '28.10.2026', result: '−1,3 %' } }]} />
    ));
    expect(screen.getByRole('table', { name: 'Przejazdy' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Data', 'Wynik']);
    expect(container.querySelectorAll('tr[data-highlight]')).toHaveLength(1);
  });

  it('DataTable hideHeader keeps the column names for screen readers only', () => {
    renderIn(mode, <DataTable hideHeader ariaLabel="Różnice" columns={[{ key: 'm', label: 'Wskaźnik' }]} rows={[{ id: 'a', cells: { m: 'CTL' } }]} />);
    expect(screen.getByRole('columnheader', { name: 'Wskaźnik' })).toBeInTheDocument();
  });

  it('FilterSelect valueLabel shows instead of the chosen option', () => {
    renderIn(mode, <FilterSelect ariaLabel="Okres B" label="Okres B" value="84" valueLabel="20.08.2026 – 11.11.2026" onChange={() => undefined}
      options={[{ value: '84', label: 'Ostatnie 12 tygodni' }]} />);
    expect(screen.getByRole('combobox', { name: 'Okres B' })).toHaveTextContent('20.08.2026 – 11.11.2026');
  });

  it('CompareChart names the chart, lists both periods and boxes the callout; status replaces the chart', () => {
    const series = [{ key: 'a', label: 'Okres A', period: 'a' as const }, { key: 'b', label: 'Okres B', period: 'b' as const }];
    const { rerender } = renderIn(mode, (
      <CompareChart title="Krzywa mocy" ariaLabel="Krzywa mocy A i B" data={[{ s: 5, a: 900, b: 950 }, { s: 60, a: 400, b: 420 }]} xKey="s" xScale="log"
        xTicks={[{ value: 5, label: '5 s' }]} yUnit="W" legend="footer" series={series}
        callout={{ label: 'Moc 20 min', a: '258', b: '273', unit: 'W', change: '+15 W', tone: 'success' }} />
    ));
    expect(screen.getByRole('heading', { name: 'Krzywa mocy' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Krzywa mocy A i B' })).toBeInTheDocument();
    expect(screen.getByText('Okres A')).toBeInTheDocument();
    expect(screen.getByText('+15 W')).toBeInTheDocument();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><CompareChart title="Krzywa mocy" ariaLabel="Krzywa mocy A i B" data={[]} xKey="s" xTicks={[]}
      series={series} status={<p>Brak danych</p>} /></ThemeProvider>);
    expect(screen.queryByRole('img', { name: 'Krzywa mocy A i B' })).not.toBeInTheDocument();
    expect(screen.getByText('Brak danych')).toBeInTheDocument();
  });

  it('ZoneBars lists each zone with its share and time', () => {
    renderIn(mode, <ZoneBars ariaLabel="Strefy" zones={[{ zone: 'Z1', fraction: 0.18, time: '17:28' }, { zone: 'Z3', fraction: 0.28, time: '27:10' }]} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('28 %')).toBeInTheDocument(); // the thin space is normalised to a space
  });

  it('CalendarDay is a named toggle when clickable and a named image otherwise', () => {
    const onClick = vi.fn();
    const { rerender } = renderIn(mode, <CalendarDay day={12} state="planned" ariaLabel="12 listopada, zaplanowany" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: '12 listopada, zaplanowany' }));
    expect(onClick).toHaveBeenCalled();
    rerender(<ThemeProvider theme={createAppTheme(mode)}><CalendarDay day={13} state="rest" ariaLabel="13 listopada, odpoczynek" /></ThemeProvider>);
    expect(screen.getByRole('img', { name: '13 listopada, odpoczynek' })).toBeInTheDocument();
  });

  it('WorkoutTile with `to` is one link holding the name and profile', () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={createAppTheme(mode)}>
          <WorkoutTile title="Tempo 2×20" meta="75 min • 80 TSS" to="/plan/1" segments={[{ durationSec: 600, level: 1, zone: 'Z3' }]} />
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Tempo 2×20/ })).toHaveAttribute('href', '/plan/1');
  });

  it('PlayerReadout and StepProgress show the live figure and a named step bar', () => {
    renderIn(mode, (
      <>
        <PlayerReadout emphasis="primary" label="Moc" value="278 W" />
        <StepProgress step="Krok 2 z 4" title="Tempo – 20:00" remainingLabel="Pozostało" remaining="12:46" progress={0.5} ariaLabel="Postęp kroku" />
      </>
    ));
    expect(screen.getByText('278 W')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Postęp kroku' })).toHaveAttribute('aria-valuenow', '50');
  });

  it('PowerProfileThumb draws one zone-coloured bar per segment', () => {
    const { container } = renderIn(mode, (
      <PowerProfileThumb ariaLabel="Tempo 2×20" segments={[
        { durationSec: 600, level: 0.5, zone: 'Z1' }, { durationSec: 1200, level: 0.85, zone: 'Z3' }, { durationSec: 300, level: 0.4, zone: 'Z1' },
      ]} />
    ));
    expect(screen.getByRole('img', { name: 'Tempo 2×20' })).toBeInTheDocument();
    expect(container.querySelectorAll('rect:not([fill^="url"])')).toHaveLength(3);
  });

  it('PowerProfileThumb as the player profile: axis labels, playhead and ridden trace', () => {
    const { container } = renderIn(mode, (
      <PowerProfileThumb ariaLabel="Profil" max={130} ticks={[{ level: 100, label: '100%' }]} progress={0.25}
        trace={[{ sec: 0, level: 50 }, { sec: 60, level: 300 }]} segments={[{ durationSec: 600, level: 97, zone: 'Z4' }]} />
    ));
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByTestId('profile-progress')).toHaveStyle({ left: '25%' });
    // the ridden line is clamped to the scale
    expect(container.querySelector('polyline')?.getAttribute('points')).toMatch(/^0,61\.538\d* 60,0$/);
  });

  it('PlayerStep is the page heading with the countdown and a named step bar', () => {
    renderIn(mode, (
      <PlayerStep title="Próg 1" duration="10 min" target="266–280" unit="W" countdown="05:48" countdownLabel="do końca kroku"
        progress={0.42} progressLabel="Postęp kroku" scale={['04:12', '10:00']} next="Następny: Przerwa" note="Równo" />
    ));
    expect(screen.getByRole('heading', { level: 1, name: 'Próg 1' })).toBeInTheDocument();
    expect(screen.getByText('266–280')).toBeInTheDocument();
    expect(screen.getByText('05:48')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Postęp kroku' })).toHaveAttribute('aria-valuenow', '42');
    expect(screen.getByText('Równo')).toBeInTheDocument();
  });

  it('StorySlide shows eyebrow, big figure and stats; PhotoTile is a named button; MediaCaption titles the photo', () => {
    const onOpen = vi.fn();
    renderIn(mode, (
      <>
        <StorySlide gradient={5} icon={<BoltIcon />} eyebrow="Twój tydzień" value="182 km" stats={[{ label: 'Czas', value: '6:40' }]} note="Dalej tak" />
        <StoryProgress total={4} current={1} progress={40} />
        <PhotoTile src="/p.jpg" caption="Poranna jazda" aria-label="Otwórz zdjęcie" onClick={onOpen} />
        <MediaCaption title="Poranna jazda" subtitle="14.12.2026" action={<button type="button">Otwórz</button>} />
        <PageDots count={3} current={1} />
        <DayDot radius={8} filled />
        <RoundAction aria-label="Zamknij" variant="overlay" size="sm" disabled />
      </>
    ));
    expect(screen.getByText('Twój tydzień')).toBeInTheDocument();
    expect(screen.getByText('182 km')).toBeInTheDocument();
    expect(screen.getByText('6:40')).toBeInTheDocument();
    expect(screen.getByText('Dalej tak')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Otwórz zdjęcie' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Poranna jazda')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Zamknij' })).toBeDisabled();
  });

  it('StepList is a named ordered list that marks the current step', () => {
    renderIn(mode, (
      <StepList ariaLabel="Kroki treningu" items={[
        { name: 'Rozgrzewka', duration: '10 min', target: '140–196 W', zone: 'Z2', state: 'done' },
        { name: 'Próg 1', duration: '10 min', target: '266–280 W', zone: 'Z4', state: 'current' },
        { name: 'Swobodnie', duration: 'LAP', target: 'Dowolna', zone: null, state: 'upcoming' },
      ]} />
    ));
    const list = screen.getByRole('list', { name: 'Kroki treningu' });
    expect(list.tagName).toBe('OL');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Próg 1').closest('li')).toHaveAttribute('aria-current', 'step');
  });

  it('ToggleGroup multiple adds and removes options from the set', () => {
    const onChange = vi.fn();
    renderIn(mode, (
      <ToggleGroup multiple ariaLabel="Czasy" value={['5s']} onChange={onChange}
        items={[{ value: '5s', label: '5s' }, { value: '1min', label: '1min' }]} />
    ));
    expect(screen.getByRole('button', { name: '5s' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '1min' }));
    expect(onChange).toHaveBeenLastCalledWith(['5s', '1min']);
    fireEvent.click(screen.getByRole('button', { name: '5s' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('ToggleGroup does not report a disabled option', () => {
    const onChange = vi.fn();
    renderIn(mode, (
      <ToggleGroup variant="segmented" ariaLabel="Tryb" value="free" onChange={onChange}
        items={[{ value: 'erg', label: 'ERG', disabled: true }, { value: 'free', label: 'Wolna' }]} />
    ));
    expect(screen.getByRole('button', { name: 'ERG' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'ERG' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Wolna' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('CheckInScale is a radiogroup that reports the picked value', () => {
    const onChange = vi.fn();
    const { rerender } = renderIn(mode, <CheckInScale label="Sen" value={null} onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'Sen' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Sen 4' }));
    expect(onChange).toHaveBeenCalledWith(4);
    rerender(<ThemeProvider theme={createAppTheme(mode)}><CheckInScale label="Sen" value={4} onChange={onChange} /></ThemeProvider>);
    expect(screen.getByRole('radio', { name: 'Sen 4' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Sen 3' })).toHaveAttribute('aria-checked', 'false');
  });

  it('SectionNav is a named tablist that marks the current section and reports the picked one', () => {
    const onChange = vi.fn();
    renderIn(mode, <SectionNav ariaLabel="Sekcje" idPrefix="s" value="a" onChange={onChange}
      items={[{ value: 'a', label: 'Ogólne', description: 'Motyw' }, { value: 'b', label: 'Sync' }]} />);
    expect(screen.getByRole('tablist', { name: 'Sekcje' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Ogólne' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Ogólne' })).toHaveAttribute('aria-controls', 's-panel-a');
    fireEvent.click(screen.getByRole('tab', { name: 'Sync' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('SegmentedTabs reports the clicked tab value', () => {
    const onChange = vi.fn();
    renderIn(mode, (
      <SegmentedTabs ariaLabel="Analiza" value="compare" onChange={onChange}
        items={[{ value: 'compare', label: 'Porównaj' }, { value: 'load', label: 'Obciążenie' }]} />
    ));
    expect(screen.getByRole('tab', { name: 'Porównaj' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Obciążenie' }));
    expect(onChange).toHaveBeenCalledWith('load');
  });

  it('StatusList ordered renders a named numbered list of StatusItems', () => {
    renderIn(mode, <StatusList ordered ariaLabel="Segmenty"><StatusItem highlighted>Kocierz</StatusItem><StatusItem>Żywiec</StatusItem></StatusList>);
    const list = screen.getByRole('list', { name: 'Segmenty' });
    expect(list.tagName).toBe('OL');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('MapFrame passes the role and name through; MapOverlay shows its title over the map with a ColorRamp', () => {
    renderIn(mode, (
      <MapFrame role="region" aria-label="Mapa" rounded surface="canvas">
        <MapOverlay placement="top-right" title="Intensywność">
          <ColorRamp colors={['currentColor', 'currentColor']} scale={['Rzadziej', 'Częściej']} />
        </MapOverlay>
      </MapFrame>
    ));
    expect(screen.getByRole('region', { name: 'Mapa' })).toBeInTheDocument();
    for (const text of ['Intensywność', 'Rzadziej', 'Częściej']) expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('PageDots draws one hidden dot per page', () => {
    const { container } = renderIn(mode, <PageDots count={4} current={1} />);
    const root = container.querySelector('[aria-hidden="true"]');
    expect(root?.children).toHaveLength(4);
  });

  it('SelectableCard reports click and hover', () => {
    const onClick = vi.fn();
    const onMouseEnter = vi.fn();
    renderIn(mode, <SelectableCard stripe="currentColor" record onClick={onClick} onMouseEnter={onMouseEnter}>Okrążenie 1</SelectableCard>);
    fireEvent.mouseEnter(screen.getByText('Okrążenie 1'));
    fireEvent.click(screen.getByText('Okrążenie 1'));
    expect(onMouseEnter).toHaveBeenCalled();
    expect(onClick).toHaveBeenCalled();
  });

  it('ChartTooltipCard shows the title, figures with notes and note-only lines', () => {
    renderIn(mode, (
      <ChartTooltipCard title="12.03" rows={[
        { key: 'ctl', label: <LegendDot size="body" color="currentColor" label="Fitness" />, value: '61.4', note: '+0.8' },
        { key: 'dur', label: '12:00' },
      ]} />
    ));
    for (const text of ['12.03', 'Fitness', '61.4', '+0.8', '12:00']) expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('EmptyValue hides the dash from assistive tech but keeps the label', () => {
    const { container } = renderIn(mode, <EmptyValue label="Brak oceny" />);
    expect(screen.getByText('Brak oceny')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('–');
  });

  it('RankTrophy names the podium place and stays silent past third', () => {
    const { container } = renderIn(mode, <><RankTrophy rank={1} label="Złoty puchar" /><RankTrophy rank={4} label="Czwarty" /></>);
    expect(screen.getByRole('img', { name: 'Złoty puchar' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Czwarty')).toBeNull();
    expect(container.querySelectorAll('[role="img"]')).toHaveLength(1);
  });

  it('IconRail marks only the current section', () => {
    render(
      <MemoryRouter initialEntries={['/analytics']}>
        <ThemeProvider theme={createAppTheme(mode)}>
          <IconRail ariaLabel="Nawigacja" groups={[[
            { key: 'today', label: 'Dzisiaj', to: '/', icon: <BoltIcon /> },
            { key: 'analytics', label: 'Analiza', to: '/analytics', icon: <BoltIcon /> },
          ]]} />
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole('navigation', { name: 'Nawigacja' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Analiza' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dzisiaj' })).not.toHaveAttribute('aria-current');
  });
});

it('ui components tolerate MUI base theme without app tokens', () => {
  render(<Widget title="Bez tokenów"><ProgressTrack value={50} ariaLabel="p" /></Widget>);
  expect(screen.getByText('Bez tokenów')).toBeInTheDocument();
  render(
    <>
      <ReadinessGauge value={50} label="g" emptyLabel="-" />
      <ProfileBand values={[1, 2]} />
      <PowerProfileThumb ariaLabel="t" segments={[{ durationSec: 60, level: 1, zone: 'Z4' }]} />
      <CheckInScale label="s" value={2} onChange={() => {}} />
      <EmptyValue label="e" showLabel />
    </>,
  );
  expect(screen.getByText('50%')).toBeInTheDocument();
});

describe('TrendChart and HourTile', () => {
  it('TrendChart names the chart and lists the stacked parts in a legend', () => {
    renderIn('dark', (
      <TrendChart kind="bars" xKey="d" ariaLabel="Fazy snu" unit="h" data={[{ d: '01', deep: 1.5, awake: 0.3 }]}
        series={[{ key: 'deep', label: 'Głęboki' }, { key: 'awake', label: 'Wybudzenia', muted: true }]} />
    ));
    expect(screen.getByRole('img', { name: 'Fazy snu' })).toBeInTheDocument();
    expect(screen.getByText('Głęboki')).toBeInTheDocument();
    expect(screen.getByText('Wybudzenia')).toBeInTheDocument();
  });

  it('HourTile shows the caption and keeps the reading in its name', () => {
    renderIn('dark', <HourTile hour="10" icon={<BoltIcon />} value="15°" score={82} caption="9 km/h" ariaLabel="10:00, ocena 82" />);
    expect(screen.getByRole('img', { name: '10:00, ocena 82' })).toBeInTheDocument();
    expect(screen.getByText('9 km/h')).toBeInTheDocument();
  });
});
