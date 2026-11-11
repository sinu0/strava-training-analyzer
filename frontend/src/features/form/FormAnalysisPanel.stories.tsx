import { formQueryKeys } from '@/features/form/useForm';
import { disabledFormModel, FORM_RANGE, formQueries, untrainedFormModel } from '@/storybook/fixtures/form';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import FormAnalysisPanel from './FormAnalysisPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Analysis → Form tab: daily form chart with good/bad day counts, best and worst rides (links to the
 * activity), the model card and its validation card. Before the first training it shows an empty state.
 *
 * Data: `useFormModel` → `GET /v2/form/model`, `useFormHistory(from,to)` → `GET /v2/form/history`
 * (keys `['v2','form','model']`, `['v2','form','history',from,to]`), `useTrainFormModel` → `POST /v2/form/jobs`.
 * Built from `@/ui` `ChartFrame`, `Widget`, `StatusPill`, `Surface`, `EmptyState`, `LoadingState`, `ErrorState`
 * + `FormHistoryChart`, `FormModelCard`, `FormValidationCard`.
 *
 * Do: keep the model card visible in every state. Don't: fetch history before the model is enabled or trained.
 */
const meta = {
  title: 'Features/form/FormAnalysisPanel',
  component: FormAnalysisPanel,
  args: { ...FORM_RANGE },
  // a11y todo (component defects): heading-order — `subtitle2`/`subtitle1` render as <h6> after Widget/EmptyState titles;
  // Loading: aria-progressbar-name — the @/ui LoadingState progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: formQueries() },
} satisfies Meta<typeof FormAnalysisPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NotTrained: Story = { parameters: { queryData: [[formQueryKeys.model, untrainedFormModel]] } };

export const Disabled: Story = { parameters: { queryData: [[formQueryKeys.model, disabledFormModel]] } };

/** The query never settles (`pendingApi`). */
export const Loading: Story = {
  parameters: { queryData: [] },
  beforeEach: pendingApi,
};
