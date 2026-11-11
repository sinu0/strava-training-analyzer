import AutoGraphOutlinedIcon from '@mui/icons-material/AutoGraphOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import FitnessCenterOutlinedIcon from '@mui/icons-material/FitnessCenterOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { Box } from '@mui/material';
import { useSearchParams } from 'react-router-dom';

import TrainingContextPanel from '@/components/training/TrainingContextPanel';
import WeeklyReviewPanel from '@/components/training/WeeklyReviewPanel';
import { Page, SegmentedTabs } from '@/ui';
import { localDate } from '@/utils/localDate';

import { planMessages } from './messages';
import PlanCalendar from './PlanCalendar';
import PlanLibrary from './PlanLibrary';
import PlanScenario from './PlanScenario';

type PlanTab = 'calendar' | 'library' | 'scenario' | 'context' | 'review';
const TABS: PlanTab[] = ['calendar', 'library', 'scenario', 'context', 'review'];

export default function PlanPage() {
  const t = planMessages.useT();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab') as PlanTab | null;
  const tab: PlanTab = requested && TABS.includes(requested) ? requested : 'calendar';
  const from = params.get('from') ?? localDate();
  const scenarioTo = new Date(`${from}T12:00:00Z`);
  scenarioTo.setUTCDate(scenarioTo.getUTCDate() + 41);
  const to = params.get('to') ?? scenarioTo.toISOString().slice(0, 10);

  const changeTab = (next: string) => {
    const updated = new URLSearchParams(params);
    if (next === 'calendar') updated.delete('tab'); else updated.set('tab', next);
    setParams(updated);
  };

  const changeRange = (key: 'from' | 'to', value: string) => {
    const updated = new URLSearchParams(params);
    updated.set('tab', 'scenario');
    updated.set(key, value);
    setParams(updated);
  };

  return (
    <Page eyebrow={t('pageEyebrow')} title={t('pageTitle')} subtitle={t('pageSubtitle')} maxWidth={1320}>
      <Box sx={{ mb: 3 }}>
        <SegmentedTabs ariaLabel={t('tabsAria')} value={tab} onChange={changeTab} items={[
          { value: 'calendar', label: t('tabs.calendar'), icon: <CalendarMonthOutlinedIcon /> },
          { value: 'library', label: t('tabs.library'), icon: <FitnessCenterOutlinedIcon /> },
          { value: 'scenario', label: t('tabs.scenario'), icon: <AutoGraphOutlinedIcon /> },
          { value: 'context', label: t('tabs.context'), icon: <FlagOutlinedIcon /> },
          { value: 'review', label: t('tabs.review'), icon: <FactCheckOutlinedIcon /> },
        ]} />
      </Box>
      {tab === 'calendar' && <PlanCalendar />}
      {tab === 'library' && <PlanLibrary />}
      {tab === 'scenario' && <PlanScenario from={from} to={to} onRangeChange={changeRange} />}
      {tab === 'context' && <TrainingContextPanel />}
      {tab === 'review' && <WeeklyReviewPanel />}
    </Page>
  );
}
