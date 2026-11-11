
import AddIcon from '@mui/icons-material/Add';
import FlagIcon from '@mui/icons-material/Flag';
import { Button, Stack } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';

import PullToRefreshPanel from '@/components/common/PullToRefreshPanel';
import AddWeightDialog from '@/components/weight/AddWeightDialog';
import { weightMessages } from '@/components/weight/messages';
import WeightChart from '@/components/weight/WeightChart';
import WeightGoalDialog from '@/components/weight/WeightGoalDialog';
import WeightHistoryTable from '@/components/weight/WeightHistoryTable';
import WeightOverview from '@/components/weight/WeightOverview';
import { useFormDialog } from '@/hooks/useFormDialog';
import {
  useAddWeight,
  useDeleteWeightGoal,
  useSetWeightGoal,
  useWeightOverview,
} from '@/hooks/useWeight';
import { getLocale } from '@/i18n';
import { ErrorState, Page, SkeletonCard } from '@/ui';
import { getApiErrorMessage } from '@/utils/errorHandling';
import { localDate } from '@/utils/localDate';

import type { FormEvent } from 'react';

function getTodayDate(): string {
  return localDate();
}

export default function WeightPage() {
  const t = weightMessages.useT();
  const queryClient = useQueryClient();
  const overviewQuery = useWeightOverview();
  const addWeight = useAddWeight();
  const setGoal = useSetWeightGoal();
  const deleteGoal = useDeleteWeightGoal();

  const addWeightDialog = useFormDialog({
    weightKg: '',
    recordedDate: getTodayDate(),
    notes: '',
  });
  const goalDialog = useFormDialog({
    targetWeightKg: '',
    targetDate: '',
  });

  const overview = overviewQuery.data;
  const goal = overview?.goal ?? null;
  const history = overview?.history ?? [];

  const weeklyChange = overview?.weeklyWeightChange ?? null;
  const currentWeight = overview?.currentWeightKg ?? null;
  const kg = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const verdict = (() => {
    if (currentWeight == null) return t('page.verdictEmpty');
    if (!goal) return t('page.verdictNoGoal');
    const target = kg.format(Number(goal.targetWeightKg));
    const remaining = Math.abs(Number(currentWeight) - Number(goal.targetWeightKg));
    if (remaining < 0.05) return t('page.verdictGoalReached', { target });
    return weeklyChange != null
      ? t('page.verdictGoalPace', { target, remaining: kg.format(remaining), pace: new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(Number(weeklyChange)) })
      : t('page.verdictGoal', { target, remaining: kg.format(remaining) });
  })();

  const openAddWeightDialog = () => {
    addWeightDialog.openDialog({ recordedDate: getTodayDate() });
  };

  const openGoalDialog = () => {
    goalDialog.openDialog(
      goal
        ? {
            targetWeightKg: Number(goal.targetWeightKg).toString(),
            targetDate: goal.targetDate.slice(0, 10),
          }
        : undefined,
    );
  };

  const handleAddWeightSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const weightKg = Number.parseFloat(addWeightDialog.values.weightKg);
    if (!Number.isFinite(weightKg) || weightKg <= 0 || !addWeightDialog.values.recordedDate) {
      return;
    }

    addWeight.mutate(
      {
        weightKg,
        recordedDate: addWeightDialog.values.recordedDate,
        notes: addWeightDialog.values.notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          addWeightDialog.closeDialog();
        },
      },
    );
  };

  const handleGoalSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const targetWeightKg = Number.parseFloat(goalDialog.values.targetWeightKg);
    if (!Number.isFinite(targetWeightKg) || targetWeightKg <= 0 || !goalDialog.values.targetDate) {
      return;
    }

    setGoal.mutate(
      {
        targetWeightKg,
        targetDate: goalDialog.values.targetDate,
      },
      {
        onSuccess: () => {
          goalDialog.closeDialog();
        },
      },
    );
  };

  const handleDeleteGoal = () => {
    if (!goal) {
      return;
    }

    deleteGoal.mutate(goal.id);
  };

  if (overviewQuery.isLoading) {
    return (
      <Page
        maxWidth={1200}
        title={t('page.title')}
        breadcrumbs={[
          { label: t('page.breadcrumbDashboard'), href: '/' },
          { label: t('page.title') },
        ]}
      >
        <Stack spacing={3}>
          <SkeletonCard height={260} />
          <SkeletonCard height={300} />
        </Stack>
      </Page>
    );
  }

  if (overviewQuery.isError) {
    return (
      <Page maxWidth={1200} title={t('page.title')}>
        <ErrorState
          message={getApiErrorMessage(
            overviewQuery.error,
            t('page.loadError'),
          )}
          onRetry={() => {
            void overviewQuery.refetch();
          }}
        />
      </Page>
    );
  }

  return (
    <Page
      maxWidth={1200}
      title={t('page.title')}
      subtitle={verdict}
      breadcrumbs={[
        { label: t('page.breadcrumbDashboard'), href: '/' },
        { label: t('page.title') },
      ]}
      actions={(
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<FlagIcon />}
            onClick={openGoalDialog}
            size="small"
          >
            {goal ? t('page.changeGoal') : t('page.setGoal')}
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openAddWeightDialog}
            size="small"
          >
            {t('page.addWeight')}
          </Button>
        </Stack>
      )}
    >
      <PullToRefreshPanel
        onRefresh={async () => {
          await queryClient.refetchQueries();
        }}
      >
        <Stack spacing={{ xs: 4, md: 5 }}>
          <WeightOverview
            overview={overview}
            isDeletingGoal={deleteGoal.isPending}
            onOpenGoalDialog={openGoalDialog}
            onDeleteGoal={handleDeleteGoal}
          />
          <WeightChart history={history} goal={goal} />
          <WeightHistoryTable history={history} />
        </Stack>
      </PullToRefreshPanel>
      <AddWeightDialog
        dialog={addWeightDialog}
        pending={addWeight.isPending}
        onSubmit={handleAddWeightSubmit}
      />
      <WeightGoalDialog
        dialog={goalDialog}
        pending={setGoal.isPending}
        onSubmit={handleGoalSubmit}
      />
    </Page>
  );
}
