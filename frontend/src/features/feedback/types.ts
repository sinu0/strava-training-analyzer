import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];

export type ActivityFeedback = Schemas['ActivityFeedbackDto'];
export type ActivityFeedbackRequest = Schemas['ActivityFeedbackRequest'];
export type PendingFeedback = Schemas['PendingFeedbackDto'];
export type PendingFeedbackList = Schemas['PendingFeedbackListDto'];
