import type { ApiShape, Schemas } from '@/types/schema';
export const DASHBOARD_WIDGET_TYPES = [
  'decision',
  'recovery',
  'load',
  'lastActivity',
  'nextWorkout',
  'weather',
  'weeklyVolume',
  'goal',
] as const;

export type DashboardWidgetType = (typeof DASHBOARD_WIDGET_TYPES)[number];

export interface DashboardWidgetSettings {
  title?: string;
  compact?: boolean;
}

export type DashboardWidget = ApiShape<Schemas['DashboardWidgetDto'], {
  type: DashboardWidgetType;
  settings: DashboardWidgetSettings;
}>;

export type UiPreferences = ApiShape<Schemas['UiPreferencesDto'], {
  schemaVersion: number;
  revision: number;
  dashboard: {
    widgets: DashboardWidget[];
  };
  mobileNavigation: string[];
  warnings?: string[];
}>;
