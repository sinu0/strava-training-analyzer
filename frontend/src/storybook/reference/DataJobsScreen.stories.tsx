import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import { buildJobModel } from '@/features/data/dataJobsModel';
import DataJobsView from '@/features/data/DataJobsView';
import type { ProcessingJob } from '@/features/data/useDataJobs';
import { FormModelCard } from '@/features/form/FormModelCard';
import { completedImportJob, dataQualitySummary, failedImportJob, retryableImportJob } from '@/storybook/fixtures/data';
import { formModel } from '@/storybook/fixtures/form';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** Data & jobs `/data` in the real shell: the divided-list pattern (no mockup), props-only `DataJobsView` + `buildJobModel`. */
const meta = {
  title: 'Reference/Screens/DataJobs',
  parameters: { layout: 'fullscreen', route: '/data' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const NOW = Date.parse('2026-11-11T07:00:00Z');

function Screen({ job, quality = 'ready' }: { job?: ProcessingJob; quality?: 'loading' | 'error' | 'ready' }) {
  const model = buildJobModel(job, { pending: false, retryPending: false, now: NOW });
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/data" element={(
          <DataJobsView
            quality={{ status: quality, data: quality === 'ready' ? dataQualitySummary : undefined, onRetry: () => undefined }}
            format={(value) => value.toLocaleString('pl-PL')}
            job={job}
            model={model}
            retryTime={model.retryAt ? new Date(model.retryAt).toLocaleString('pl-PL', { timeZone: 'UTC' }) : null}
            onImport={() => undefined}
            onRecalculate={() => undefined}
            onRetry={() => undefined}
            formModel={<FormModelCard model={formModel} training={false} onTrain={() => undefined} />}
          />
        )} />
      </Route>
    </Routes>
  );
}

export const Completed: Story = { render: () => <Screen job={completedImportJob} /> };
export const RetryScheduled: Story = { render: () => <Screen job={retryableImportJob} /> };
export const Failed: Story = { render: () => <Screen job={failedImportJob} /> };
/** No job yet; the quality summary failed. */
export const NoJobQualityError: Story = { render: () => <Screen quality="error" /> };
export const Phone: Story = { render: () => <Screen job={retryableImportJob} />, globals: { viewport: { value: 'mobile1' } } };
