import { Stack } from '@mui/material';

import CalibrationChart from './CalibrationChart';
import SensorPeriodsSection from './SensorPeriodsSection';

/** Settings → Sensors: reliability periods, detected meter problems and the climb calibration check. */
export default function SensorsTab() {
  return (
    <Stack spacing={2.5}>
      <SensorPeriodsSection />
      <CalibrationChart />
    </Stack>
  );
}
