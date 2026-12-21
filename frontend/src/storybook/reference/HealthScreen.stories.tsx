import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { buildHealthModel, type HealthModelInput } from '@/features/health/healthModel';
import HealthView from '@/features/health/HealthView';
import { healthMessages } from '@/features/health/messages';
import { emptyHealthOverview, healthOverview, healthTimeline, recoveryStatus, unknownRecovery } from '@/storybook/fixtures/health';
import { Page } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The health screen in the real shell at the mockup viewport (no mockup: the analysis chart-panel pattern): `HealthView`
 * takes props only, the model is built from the fixtures with the real `buildHealthModel`.
 */
const meta = {
  title: 'Reference/Screens/Health',
  parameters: { layout: 'fullscreen', route: '/health' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const FIELDS = ['form.hrv', 'form.restingHr', 'form.sleep', 'metrics.bodyBattery', 'form.stress'] as const;

function Screen({ data }: { data: Omit<HealthModelInput, 't' | 'locale'> }) {
  const entry = {
    fields: FIELDS.map((key) => ({ key, label: healthMessages.t(key), value: '', onChange: () => undefined, min: 0, max: 300 })),
    saving: false, error: null, onSave: () => undefined,
  };
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/health" element={(
          <Page maxWidth={1480}>
            <HealthView model={buildHealthModel({ ...data, t: healthMessages.t, locale: 'pl-PL' })} entry={entry} />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Overview: Story = { render: () => <Screen data={{ overview: healthOverview(), timeline: healthTimeline(), recovery: recoveryStatus }} /> };

/** No wellness data synced yet: no score, empty chart tabs. */
export const Empty: Story = { render: () => <Screen data={{ overview: emptyHealthOverview, timeline: [], recovery: unknownRecovery }} /> };
