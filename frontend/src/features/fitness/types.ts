import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];

export type HrModelHistory = Schemas['HrModelHistoryDto'];
export type HrModelDay = Schemas['HrModelDayDto'];
export type HrModelReference = Schemas['HrModelReferenceDto'];
export type RideCardiacCost = Schemas['RideCardiacCostDto'];
export type TrainingState = Schemas['TrainingStateDto'];
export type Forecast = Schemas['ForecastDto'];
export type TrainingBlocks = Schemas['TrainingBlocksDto'];
