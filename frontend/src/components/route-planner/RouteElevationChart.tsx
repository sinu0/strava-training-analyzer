import SettingsSection from '@/components/settings/SettingsSection';

import { routePlannerControlsMessages } from './messages';
import ElevationProfile from '../route/ElevationProfile';

import type { ElevationPoint } from '../../types/route';

export interface RouteElevationChartProps {
  elevationPoints: ElevationPoint[];
  onHover: (index: number | null) => void;
}

/** Elevation profile under the map: display heading, then the area chart (or one calm hint line). */
export default function RouteElevationChart({ elevationPoints, onHover }: RouteElevationChartProps) {
  const t = routePlannerControlsMessages.useT();
  return (
    <SettingsSection level="h2" title={t('elevation.title')}>
      <ElevationProfile points={elevationPoints} onHover={onHover} />
    </SettingsSection>
  );
}
