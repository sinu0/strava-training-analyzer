

export interface ActivityFilters {
  sportType?: string;
  from?: string;
  to?: string;
  minDistanceKm?: number;
  maxDistanceKm?: number;
  minDurationMin?: number;
  maxDurationMin?: number;
  minAvgPowerW?: number;
  maxAvgPowerW?: number;
  minAvgHr?: number;
  maxAvgHr?: number;
  page?: number;
  size?: number;
}

export type InfiniteActivityFilters = Omit<ActivityFilters, 'page' | 'size'>;
