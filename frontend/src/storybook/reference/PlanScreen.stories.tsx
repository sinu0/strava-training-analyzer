import { useState, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { buildCalendarModel, loadWindow, monthRange } from '@/features/plan/calendarModel';
import { buildLibraryModel, NO_FILTERS } from '@/features/plan/libraryModel';
import { planMessages } from '@/features/plan/messages';
import PlanCalendarView from '@/features/plan/PlanCalendarView';
import PlanLibraryView from '@/features/plan/PlanLibraryView';
import PlanScenarioView from '@/features/plan/PlanScenarioView';
import { buildScenarioModel, type RangePreset } from '@/features/plan/scenarioModel';
import { calendarDays, loadScenario } from '@/storybook/fixtures/plan';
import { variedTemplates } from '@/storybook/fixtures/planRedesign';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The Plan templates in the real shell at the mockup viewport, each over its mockup (`docs/design/redesign/plan-*.webp`):
 * the views take props only, the models are built from fixtures with the real mappers. The real page adds the section
 * tabs above the view.
 */
const meta = {
  title: 'Reference/Screens/Plan',
  parameters: { layout: 'fullscreen', route: '/training' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TODAY = '2026-11-11';
const mockup = (name: string, width: number): MockupCrop => ({ src: `redesign/plan-${name}.webp`, rect: [0, 0, width, 992] });

function Shell({ children }: { children: ReactNode }) {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/training" element={children} />
      </Route>
    </Routes>
  );
}

function CalendarScreen() {
  const t = planMessages.useT();
  const [selected, setSelected] = useState(TODAY);
  const grid = monthRange('2026-11-01');
  const window = loadWindow(TODAY);
  const model = buildCalendarModel({
    month: '2026-11-01', selected, today: TODAY, t, locale: 'pl-PL', season: { goal: 'Rozwój FTP', deadline: '2026-12-20' },
    days: [...calendarDays(window.from, window.to, TODAY), ...calendarDays(grid.from, grid.to, TODAY)],
  });
  return <Shell><PlanCalendarView model={model} onSelect={setSelected} onMonth={() => undefined} onComplete={() => undefined} onOpenDay={() => undefined} /></Shell>;
}

export const Calendar: Story = { parameters: { mockup: mockup('calendar', 1585) }, render: () => <CalendarScreen /> };

function LibraryScreen() {
  const t = planMessages.useT();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>('template-3');
  const model = buildLibraryModel({ templates: variedTemplates, filters, selectedId, t, locale: 'pl-PL' });
  return (
    <Shell>
      <PlanLibraryView model={model} filters={filters} onFilters={setFilters} onSelect={setSelectedId}
        onSchedule={() => undefined} onStart={() => undefined} onDetails={() => undefined} />
    </Shell>
  );
}

export const Library: Story = { parameters: { mockup: mockup('library', 1586) }, render: () => <LibraryScreen /> };

function ScenarioScreen() {
  const t = planMessages.useT();
  const [preset, setPreset] = useState<RangePreset>('6w');
  const [target, setTarget] = useState('2026-12-20');
  const model = buildScenarioModel({ scenario: loadScenario, target: target === 'none' ? null : target, t, locale: 'pl-PL' });
  return (
    <Shell>
      <PlanScenarioView model={model} status="ready" onRetry={() => undefined} range={{ preset, label: '11.11.2026 – 22.12.2026' }} onPreset={setPreset}
        target={{ value: target, options: [{ value: 'none', label: t('noTarget') }, { value: '2026-12-20', label: t('targetOption', { goal: 'Wyścig', date: '20.12.2026' }) }] }}
        onTarget={setTarget} noStart={null} />
    </Shell>
  );
}

export const Scenario: Story = { parameters: { mockup: mockup('scenario', 1586) }, render: () => <ScenarioScreen /> };
