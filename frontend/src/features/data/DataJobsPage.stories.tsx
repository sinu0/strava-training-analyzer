import { formQueryKeys } from '@/features/form/useForm';
import {
  dataJobsQueries, dataQualityKey, emptyDataQualitySummary, failedImportJob, latestJobKey, retryableImportJob,
} from '@/storybook/fixtures/data';
import { untrainedFormModel } from '@/storybook/fixtures/form';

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
 * One axis: quality hero numbers (`Metric`), power-source `StatusList`, one primary import + `ActionRow`s,
 * latest job row with `StatusPill` / `ProgressTrack`, then the `FormModelCard` panel (`SettingsSection` headings).
 *
 * Do: disable every action while a job is queued/running/awaiting retry. Don't: start two jobs at once.
 */
const meta = {
  title: 'Screens/DataJobsPage',
  component: DataJobsPage,
  parameters: { layout: 'fullscreen', route: '/data', queryData: dataJobsQueries() },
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

/** The queries never settle (default in preview.tsx). */
export const Loading: Story = {
  parameters: { queryData: [] },
};
