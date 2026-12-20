import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { toSegmentRows } from '@/features/segments/segmentsModel';
import SegmentsView from '@/features/segments/SegmentsView';
import { segmentSummaries } from '@/storybook/fixtures/segmentsScreens';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** The segments catalogue in the real shell at the mockup viewport; no mockup of its own, it follows the history list. */
const meta = {
  title: 'Reference/Screens/Segments',
  parameters: { layout: 'fullscreen', route: '/segments' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/segments" element={(
          <SegmentsView
            filters={{ query: '', sort: 'recent', distance: 'all', favorite: false, climbs: false }}
            onFilterChange={() => undefined}
            total={186}
            jobs={[{
              key: 'segments', primary: true, disabled: true, onRun: () => undefined,
              label: 'Backfill historycznych segmentów: w toku', description: '124/186 aktywności · capability: AVAILABLE',
            }]}
            rows={toSegmentRows(segmentSummaries, 'pl-PL')}
            onToggleFavorite={() => undefined}
            pagination={{ page: 1, count: 7, onChange: () => undefined }}
          />
        )} />
      </Route>
    </Routes>
  );
}

export const List: Story = { render: () => <Screen /> };

export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
