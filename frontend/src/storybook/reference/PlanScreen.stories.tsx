import { useState, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { buildCalendarModel, loadWindow, monthRange } from '@/features/plan/calendarModel';
import { planMessages } from '@/features/plan/messages';
import PlanCalendarView from '@/features/plan/PlanCalendarView';
import { calendarDays } from '@/storybook/fixtures/plan';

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
