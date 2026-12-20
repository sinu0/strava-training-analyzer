import type { MatchedRidePoint, RouteGroupDetail } from '@/types/matchedRides';

import { speedChartDomain, type SpeedChartDomain } from './chartScale';

/** One ride of the route table, newest first, display-ready. */
export interface MatchedRideRow {
  id: string;
  to: string;
  name: string;
  date: string;
  time: string;
  power: string | null;
  hr: string | null;
  effort: string | null;
  /** Similarity percent, rounded ("95"). */
  match: string;
  /** "27,4" (km/h added by the view). */
  speed: string | null;
}

/** A change of the latest ride's speed, signed ("+0,9 km/h", "−1,2 km/h", "—"). */
export interface SpeedChange {
  key: 'previous' | 'average' | 'record';
  change: string;
  better: boolean;
}

export interface MatchedRidesModel {
  rideCount: number;
  version: number;
  latest: {
    name: string;
    /** Set when the latest ride beat every earlier one: the gain over the prior best; otherwise `changes` apply. */
    record: string | null;
    changes: SpeedChange[];
    speed: string | null;
    smoothed: string | null;
  } | null;
  best: string | null;
  average: string | null;
  slowest: string | null;
  chart: { points: MatchedRidePoint[]; domain: SpeedChartDomain };
  rows: MatchedRideRow[];
}

const clock = (seconds?: number | null) => {
  if (seconds == null) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Route group → the screen: headline of the latest ride vs previous / average / record, best–average–slowest, chart, rows. */
export function buildMatchedRidesModel(data: RouteGroupDetail, locale: string): MatchedRidesModel {
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const kmh = (value?: number | null) => (value != null ? decimal.format(value) : null);
  const signed = (value: number | null) => (value == null ? '—' : `${value >= 0 ? '+' : '−'}${decimal.format(Math.abs(value))} km/h`);
  const diff = (a?: number | null, b?: number | null) => (a != null && b != null ? a - b : null);

  const current = data.rides[data.rides.length - 1];
  const previous = data.rides[data.rides.length - 2];
  const speed = current?.averageSpeedKmh;
  const priorBest = data.rides.slice(0, -1).reduce<number | null>(
    (best, ride) => (ride.averageSpeedKmh == null ? best : Math.max(best ?? ride.averageSpeedKmh, ride.averageSpeedKmh)), null);
  const record = speed != null && priorBest != null && speed > priorBest ? signed(speed - priorBest) : null;
  const change = (key: SpeedChange['key'], value: number | null): SpeedChange => ({ key, change: signed(value), better: value != null && value > 0 });

  return {
    rideCount: data.rideCount,
    version: data.algorithmVersion,
    latest: current ? {
      name: current.activityName,
      record,
      changes: [
        change('previous', diff(speed, previous?.averageSpeedKmh)),
        change('average', diff(speed, data.averageSpeedKmh)),
        change('record', diff(speed, data.bestSpeedKmh)),
      ],
      speed: kmh(speed),
      smoothed: kmh(current.smoothedSpeedKmh),
    } : null,
    best: kmh(data.bestSpeedKmh),
    average: kmh(data.averageSpeedKmh),
    slowest: kmh(data.slowestSpeedKmh),
    chart: { points: data.rides, domain: speedChartDomain(data.rides.map((ride) => ride.averageSpeedKmh)) },
    rows: [...data.rides].reverse().map((ride) => ({
      id: ride.activityId,
      to: `/activities/${ride.activityId}`,
      name: ride.activityName,
      date: new Date(ride.startedAt).toLocaleDateString(locale),
      time: clock(ride.movingTimeSec),
      power: ride.averagePowerW != null ? `${ride.averagePowerW} W` : null,
      hr: ride.averageHeartrate != null ? `${ride.averageHeartrate} bpm` : null,
      effort: ride.relativeEffort != null ? String(ride.relativeEffort) : null,
      match: ride.similarityPercent.toFixed(0),
      speed: kmh(ride.averageSpeedKmh),
    })),
  };
}
