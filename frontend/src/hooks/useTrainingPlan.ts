import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import apiClient from '../api/client';

import type {
  WorkoutTemplate,
  WorkoutCategory,
  WorkoutStep,
  CalendarDay,
  TrainingPlan,
  PlanStatus,
  RecordAdjustmentFeedbackRequest,
} from '../types/training';

export function useWorkoutTemplates(category?: WorkoutCategory) {
  return useQuery<WorkoutTemplate[]>({
    queryKey: ['workout-templates', category],
    queryFn: async () => {
      const params = category ? { category } : {};
      const { data } = await apiClient.get<WorkoutTemplate[]>('/training/templates', { params });
      return data;
    },
  });
}

export function useDeleteWorkoutTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/training/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workout-templates'] });
    },
  });
}

export function useImportZwo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData();
      body.append('file', file);
      const { data } = await apiClient.post<WorkoutTemplate>('/v2/workouts/templates/import', body, {
        headers: { 'Content-Type': 'multipart/form-data' }, // the client default is JSON
        skipErrorNotification: true, // the library shows the reason
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workout-templates'] });
    },
  });
}

export interface RideCandidate {
  id: string;
  name: string | null;
  startedAt: string;
  elapsedTimeSec: number | null;
  sportType: string | null;
}

/** Cycling rides near the plan's finished run, for linking by hand. */
export function useRideCandidates(planId: string | undefined, enabled: boolean) {
  return useQuery<RideCandidate[]>({
    queryKey: ['ride-candidates', planId],
    enabled: enabled && !!planId,
    retry: false,
    queryFn: async () => (await apiClient.get<RideCandidate[]>(`/v2/workouts/scheduled/${planId}/ride-candidates`)).data,
  });
}

export function useLinkRide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ planId, activityId }: { planId: string; activityId: string }) => {
      await apiClient.post(`/v2/workouts/scheduled/${planId}/link`, { activityId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-calendar'] });
      queryClient.invalidateQueries({ queryKey: ['training-plans'] });
      queryClient.invalidateQueries({ queryKey: ['ride-candidates'] });
      queryClient.invalidateQueries({ queryKey: ['scheduled-workout'] });
      queryClient.invalidateQueries({ queryKey: ['v2', 'today'] });
    },
  });
}

// --- Calendar & Plans ---

export function useCalendarView(from: string, to: string) {
  return useQuery<CalendarDay[]>({
    queryKey: ['training-calendar', from, to],
    queryFn: async () => {
      const { data } = await apiClient.get<CalendarDay[]>('/training/calendar', {
        params: { from, to },
      });
      return data;
    },
    enabled: !!from && !!to,
  });
}

export function useUpdatePlanStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: PlanStatus }) => {
      await apiClient.put(`/training/plans/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-calendar'] });
      queryClient.invalidateQueries({ queryKey: ['training-plans'] });
    },
  });
}

export function useDeleteTrainingPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/training/plans/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-calendar'] });
      queryClient.invalidateQueries({ queryKey: ['training-plans'] });
    },
  });
}

export function useRecordAdjustmentFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (feedback: RecordAdjustmentFeedbackRequest) => {
      await apiClient.post('/training/adjustments/feedback', feedback);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-calendar'] });
    },
  });
}

// --- Programs ---

export interface WorkoutCalendarEntry {
  /** Absent for a session without a template (free ride: `name` + `scaledSteps`). */
  workoutTemplateId?: string;
  date: string;
  durationMin?: number;
  /** Plan entry name when there is no template. */
  name?: string;
  scaledSteps?: WorkoutStep[];
  notes?: string;
}

export function useCreateWorkoutEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entry: WorkoutCalendarEntry) => {
      // Backend expects CreateTrainingPlanRequest fields only
      const body = {
        date: entry.date,
        workoutTemplateId: entry.workoutTemplateId,
        plannedDurationMin: entry.durationMin,
        plannedDescription: entry.name,
        scaledSteps: entry.scaledSteps,
        notes: entry.notes ?? null,
      };
      const { data } = await apiClient.post<TrainingPlan>('/training/plans', body);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-calendar'] });
      queryClient.invalidateQueries({ queryKey: ['training-plans'] });
    },
  });
}
