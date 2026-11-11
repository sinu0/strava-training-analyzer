import { SettingsStack } from '@/components/settings/SettingsSection';

import CalibrationChart from './CalibrationChart';
import SensorPeriodsSection from './SensorPeriodsSection';

/** Settings → Sensors: reliability periods, detected meter problems and the climb calibration check. */
export default function SensorsTab() {
  return (
    <SettingsStack>
      <SensorPeriodsSection />
      <CalibrationChart />
    </SettingsStack>
  );
}
