import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { weightMessages } from '@/features/weight/messages';
import { buildWeightModel } from '@/features/weight/weightModel';
import WeightView from '@/features/weight/WeightView';
import { emptyWeightOverview, weightOverview } from '@/storybook/fixtures/weightScreens';
import type { WeightOverview } from '@/types/weight';
import { Page } from '@/ui';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The weight screen in the real shell at the mockup viewport (no mockup: the analysis chart-panel pattern): `WeightView`
 * takes props only, the model is built from the fixture with the real `buildWeightModel`.
 */
const meta = {
  title: 'Reference/Screens/Weight',
  parameters: { layout: 'fullscreen', route: '/weight' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Screen({ overview }: { overview: WeightOverview }) {
  const none = () => undefined;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/weight" element={(
          <Page maxWidth={1200}>
            <WeightView model={buildWeightModel(overview, weightMessages.t, 'pl-PL', '2026-11-11')} onAddWeight={none} onEditGoal={none} onDeleteGoal={none} />
          </Page>
        )} />
      </Route>
    </Routes>
  );
}

export const Overview: Story = { render: () => <Screen overview={weightOverview} /> };

/** New user: no measurements, no goal. */
export const Empty: Story = { render: () => <Screen overview={emptyWeightOverview} /> };
