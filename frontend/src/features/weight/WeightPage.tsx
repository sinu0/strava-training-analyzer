
import { Stack } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import PullToRefreshPanel from '@/components/common/PullToRefreshPanel';
import AddWeightDialog from '@/features/weight/components/AddWeightDialog';
import WeightGoalDialog from '@/features/weight/components/WeightGoalDialog';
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

import { weightMessages } from './messages';
import { buildWeightModel } from './weightModel';
import WeightView from './WeightView';

import type { FormEvent } from 'react';

function getTodayDate(): string {
  return localDate();
}

/** Adapter of the weight screen: `useWeightOverview` + mutations in, `WeightView` props and the two form dialogs out (`buildWeightModel`). */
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

  const locale = getLocale();
  const model = useMemo(() => buildWeightModel(overview, t, locale), [overview, t, locale]);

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

  const [confirmDelete, setConfirmDelete] = useState(false);
  const handleDeleteGoal = () => {
    if (goal) setConfirmDelete(true);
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
      breadcrumbs={[
        { label: t('page.breadcrumbDashboard'), href: '/' },
        { label: t('page.title') },
      ]}
    >
      <PullToRefreshPanel
        onRefresh={async () => {
          await queryClient.refetchQueries();
        }}
      >
        <WeightView
          model={model}
          onAddWeight={openAddWeightDialog}
          onEditGoal={openGoalDialog}
          onDeleteGoal={handleDeleteGoal}
          deletingGoal={deleteGoal.isPending}
        />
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
      <ConfirmDialog
        open={confirmDelete}
        title={t('goalDialog.confirmDeleteTitle')}
        message={t('goalDialog.confirmDelete')}
        confirmLabel={t('goalDialog.confirmDeleteAction')}
        onConfirm={() => {
          setConfirmDelete(false);
          if (goal) deleteGoal.mutate(goal.id);
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </Page>
  );
}
