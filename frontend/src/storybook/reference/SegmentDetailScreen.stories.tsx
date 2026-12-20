import { useState } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import SegmentComparisonVisual from '@/features/segments/components/SegmentComparisonVisual';
import SegmentProgressChart from '@/features/segments/components/SegmentProgressChart';
import SegmentRouteMap from '@/features/segments/components/SegmentRouteMap';
import { segmentsMessages } from '@/features/segments/messages';
import { buildSegmentDetailModel, toggleEffort } from '@/features/segments/segmentDetailModel';
import SegmentDetailView from '@/features/segments/SegmentDetailView';
import { segmentComparison, segmentDetail } from '@/storybook/fixtures/segmentsScreens';
import { Page } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** The segment detail in the real shell at the mockup viewport; no mockup of its own, it follows the ride detail. */
const meta = {
  title: 'Reference/Screens/Segment detail',
  parameters: { layout: 'fullscreen', route: `/segments/${segmentDetail.segment.id}` },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen() {
  const [selection, setSelection] = useState<{ selected: string[]; reference?: string }>({ selected: ['effort-1'], reference: 'effort-1' });
  const { segment, efforts } = segmentDetail;
  const model = buildSegmentDetailModel({ detail: segmentDetail, t: segmentsMessages.t, locale: 'pl-PL' });
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/segments/:id" element={(
          <Page maxWidth={1200} breadcrumbs={[{ label: 'Segmenty', href: '/segments' }, { label: segment.name }]}>
            <SegmentDetailView
              model={model}
              backLabel="Katalog"
              onBack={() => undefined}
              map={<SegmentRouteMap routes={[{ id: segment.id, label: segment.name, polyline: segment.routePolyline ?? '' }]} height={280} ariaLabel={`Mapa segmentu ${segment.name}`} />}
              progress={<SegmentProgressChart efforts={efforts} height={170} />}
              comparison={<SegmentComparisonVisual comparison={segmentComparison} />}
              selected={selection.selected}
              reference={selection.reference}
              onToggle={(id) => setSelection((s) => toggleEffort(s.selected, s.reference, id))}
              onReference={(id) => setSelection((s) => ({ ...s, reference: id }))}
            />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Detail: Story = { render: () => <Screen /> };

export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
