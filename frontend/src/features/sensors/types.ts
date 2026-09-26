import type { components } from '@/api/generated/schema';

type Schemas = components['schemas'];

export type SensorPeriod = Schemas['SensorPeriodDto'];
export type CalibrationPoint = Schemas['PowerCalibrationPointDto'];
export type ActivitySensorQuality = Schemas['ActivitySensorQualityDto'];
export type SensorStatus = Schemas['SensorStatusDto'];
export type SensorOverrideRequest = Schemas['SensorOverrideRequest'];

export type SensorKind = 'POWER' | 'HR';
export type SensorTrust = 'TRUSTED' | 'SUSPECT' | 'UNTRUSTED';
