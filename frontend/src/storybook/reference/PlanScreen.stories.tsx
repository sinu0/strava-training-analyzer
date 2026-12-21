import { useState, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { buildCalendarModel, loadWindow, monthRange } from '@/features/plan/calendarModel';
import { buildReviewModel } from '@/features/plan/contextModel';
import { buildLibraryModel, NO_FILTERS } from '@/features/plan/libraryModel';
import { planMessages } from '@/features/plan/messages';
import PlanCalendarView from '@/features/plan/PlanCalendarView';
import PlanContextView from '@/features/plan/PlanContextView';
import PlanLibraryView from '@/features/plan/PlanLibraryView';
import PlanReviewView from '@/features/plan/PlanReviewView';
import PlanScenarioView from '@/features/plan/PlanScenarioView';
import { buildScenarioModel, type RangePreset } from '@/features/plan/scenarioModel';
import { calendarDays, loadScenario, trainingContext, weeklyReview, weeklyReviewMissing } from '@/storybook/fixtures/plan';
import { variedTemplates } from '@/storybook/fixtures/planRedesign';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The Plan templates in the real shell at the mockup viewport, calendar / library / scenario over their mockup (`docs/design/redesign/plan-*.webp`),
 * context and review without one (divided-list pattern):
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

function LibraryScreen({ templates = variedTemplates }: { templates?: typeof variedTemplates }) {
  const t = planMessages.useT();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>('template-3');
  const model = buildLibraryModel({ templates, filters, selectedId, t, locale: 'pl-PL' });
  return (
    <Shell>
      <PlanLibraryView model={model} filters={filters} onFilters={setFilters} onSelect={setSelectedId}
        onSchedule={() => undefined} onStart={() => undefined} onFreeRide={() => undefined} onRampTest={() => undefined} onImportZwo={() => undefined} onDetails={() => undefined} />
    </Shell>
  );
}

export const Library: Story = { parameters: { mockup: mockup('library', 1586) }, render: () => <LibraryScreen /> };

/** No templates yet: the start buttons and the ZWO import stay, the list says how to begin. */
export const LibraryEmpty: Story = { render: () => <LibraryScreen templates={[]} /> };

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

const formatDay = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('pl-PL', { timeZone: 'UTC' });
const idle = { pending: false, error: false, success: false };

/** Goal and availability (no mockup: divided-list pattern). */
export const Context: Story = {
  render: () => <Shell><PlanContextView context={trainingContext} status="ready" onRetry={() => undefined} onSave={() => undefined} save={idle} today={TODAY} formatDay={formatDay} /></Shell>,
};

/** Fresh context after a failed save: no goal, no availability, no constraints. */
export const ContextEmpty: Story = {
  render: () => (
    <Shell>
      <PlanContextView context={{ revision: 0, environment: 'MIXED', availableMinutes: {}, constraints: [] }} status="ready" onRetry={() => undefined}
        onSave={() => undefined} save={{ ...idle, error: true }} today={TODAY} formatDay={formatDay} />
    </Shell>
  ),
};

/** Weekly review (no mockup: divided-list pattern). */
export const Review: Story = {
  render: () => <Shell><PlanReviewView model={buildReviewModel(weeklyReview, 'pl-PL')} status="ready" onRetry={() => undefined} /></Shell>,
};

/** No minutes, no RPE, no reasons: "no data", never 0. */
export const ReviewMissing: Story = {
  render: () => <Shell><PlanReviewView model={buildReviewModel(weeklyReviewMissing, 'pl-PL')} status="ready" onRetry={() => undefined} /></Shell>,
};

export const ReviewPhone: Story = { ...Review, globals: { viewport: { value: 'mobile1' } } };
