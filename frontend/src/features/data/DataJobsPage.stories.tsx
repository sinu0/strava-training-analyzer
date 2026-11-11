import { formQueryKeys } from '@/features/form/useForm';
import {
  dataJobsQueries, dataQualityKey, emptyDataQualitySummary, failedImportJob, latestJobKey, retryableImportJob,
} from '@/storybook/fixtures/data';
import { untrainedFormModel } from '@/storybook/fixtures/form';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import DataJobsPage from './DataJobsPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * `/data` — data quality summary (assessed / available / partial, power provenance), import and
 * recalculation actions, the day-form model card and the progress of the latest background job
 * (stage bar, retry info, error, manual retry).
 *
 * Data: `useDataQualitySummary` → `GET /v2/data-quality/summary` (key `['v2','data-quality','summary']`),
 * `useLatestProcessingJob` → `GET /v2/jobs/latest` (key `['v2','jobs','latest']`), `useProcessingJob(id)` →
 * `GET /v2/jobs/{id}` after starting a job, `FormModelSection` → `GET /v2/form/model`; mutations
 * `POST /v2/import-jobs`, `POST /v2/recalculation-jobs`, `POST /v2/jobs/{id}/retry`.
 * Built from `@/ui` `Page`, `Surface` (accent), `Metric`, `LoadingState`, `ErrorState`, `EmptyState` + `FormModelCard`;
 * MUI `LinearProgress`, `Chip`, `Alert`.
 *
 * Do: disable every action while a job is queued/running/awaiting retry. Don't: start two jobs at once.
 */
const meta = {
  title: 'Screens/DataJobsPage',
  component: DataJobsPage,
  // a11y todo (component defect): heading-order — section titles are `h6` right after the page <h1>; aria-progressbar-name — the @/ui LoadingState / MUI LinearProgress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/data', queryData: dataJobsQueries() },
} satisfies Meta<typeof DataJobsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const RetryScheduled: Story = { parameters: { queryData: dataJobsQueries(retryableImportJob) } };

export const Failed: Story = { parameters: { queryData: dataJobsQueries(failedImportJob) } };

/** New user: nothing imported, no job yet, model never trained. */
export const Empty: Story = {
  parameters: {
    queryData: [[dataQualityKey, emptyDataQualitySummary], [latestJobKey, null], [formQueryKeys.model, untrainedFormModel]],
  },
};

/** The queries never settle (`pendingApi`). */
export const Loading: Story = {
  parameters: { queryData: [] },
  beforeEach: pendingApi,
};
