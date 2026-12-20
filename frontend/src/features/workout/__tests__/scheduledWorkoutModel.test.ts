import { describe, expect, it } from 'vitest';

import { workoutMessages } from '@/features/workout/messages';
import { buildScheduledWorkoutModel } from '@/features/workout/scheduledWorkoutModel';
import { deliveryCapabilities, scheduledWorkout, workoutExecution } from '@/storybook/fixtures/workout';

const t = workoutMessages.t;

describe('buildScheduledWorkoutModel', () => {
  it('shows the template name, snapshot figures and the zone profile', () => {
    const model = buildScheduledWorkoutModel({ plan: scheduledWorkout, active: null, capabilities: deliveryCapabilities, t });
    expect(model.title).toBe('Próg 2 × 10 min');
    expect(model.subtitle).toBe('2026-11-11 · wersja 3');
    expect(model.description).toBe(scheduledWorkout.plannedDescription);
    expect(model.keyNumbers.map((k) => k.value)).toEqual(['45 min', '280 W', '52']);
    expect(model.profile.length).toBeGreaterThan(0);
    expect(model.resumeExecutionId).toBeNull();
    expect(model.anotherActive).toBe(false);
    expect(model.garmin).toEqual({ available: false, reason: 'Garmin Training API wymaga klucza partnerskiego.' });
  });

  it('resumes its own running execution and blocks start while another one is active', () => {
    const own = buildScheduledWorkoutModel({ plan: scheduledWorkout, active: { ...workoutExecution, scheduledWorkoutId: 'plan-1', status: 'PAUSED' }, t });
    expect(own.resumeExecutionId).toBe(workoutExecution.id);
    expect(own.anotherActive).toBe(false);
    const other = buildScheduledWorkoutModel({ plan: scheduledWorkout, active: { ...workoutExecution, scheduledWorkoutId: 'plan-other' }, t });
    expect(other.resumeExecutionId).toBeNull();
    expect(other.anotherActive).toBe(true);
    const finished = buildScheduledWorkoutModel({ plan: scheduledWorkout, active: { ...workoutExecution, scheduledWorkoutId: 'plan-1', status: 'COMPLETED' }, t });
    expect(finished.resumeExecutionId).toBeNull();
  });

  it('falls back to the description, then the untitled name, and empty figures', () => {
    const bare = { ...scheduledWorkout, workoutTemplateName: null, workoutTemplateRevision: null, plannedDurationMin: null, plannedTss: null, ftpWatts: null, workoutStepsSnapshot: [] };
    const described = buildScheduledWorkoutModel({ plan: bare, t });
    expect(described.title).toBe(scheduledWorkout.plannedDescription);
    expect(described.description).toBeNull();
    expect(described.subtitle).toBe('2026-11-11 · wersja legacy');
    expect(described.keyNumbers.map((k) => k.value)).toEqual([null, null, null]);
    expect(described.profile).toEqual([]);
    expect(described.garmin).toBeNull();
    expect(buildScheduledWorkoutModel({ plan: { ...bare, plannedDescription: null }, t }).title).toBe(t('scheduled.untitled'));
  });
});
