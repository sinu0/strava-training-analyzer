package pl.strava.analizator.domain.model;

public final class TrainingSessionRoleResolver {

    private TrainingSessionRoleResolver() {
    }

    public static TrainingSessionRole fromPlan(TrainingPlan plan) {
        if (plan == null) {
            return TrainingSessionRole.ENDURANCE;
        }
        return fromPlanType(plan.getPlannedType(), plan.getPlannedDurationMin());
    }

    public static TrainingSessionRole fromPlanType(String plannedType, Integer plannedDurationMin) {
        if ("ENDURANCE".equals(plannedType) && plannedDurationMin != null && plannedDurationMin >= 120) {
            return TrainingSessionRole.LONG_ENDURANCE;
        }
        if (plannedType == null) {
            return TrainingSessionRole.ENDURANCE;
        }
        return switch (plannedType) {
            case "THRESHOLD", "SWEET_SPOT" -> TrainingSessionRole.THRESHOLD_QUALITY;
            case "VO2MAX", "ANAEROBIC" -> TrainingSessionRole.VO2_QUALITY;
            case "RECOVERY" -> TrainingSessionRole.RECOVERY;
            default -> TrainingSessionRole.ENDURANCE;
        };
    }

    public static TrainingSessionRole fromCategory(WorkoutCategory category, Integer durationMin) {
        if (category == WorkoutCategory.ENDURANCE && durationMin != null && durationMin >= 120) {
            return TrainingSessionRole.LONG_ENDURANCE;
        }
        if (category == null) {
            return TrainingSessionRole.ENDURANCE;
        }
        return switch (category) {
            case THRESHOLD, SWEET_SPOT -> TrainingSessionRole.THRESHOLD_QUALITY;
            case VO2MAX, ANAEROBIC -> TrainingSessionRole.VO2_QUALITY;
            case RECOVERY -> TrainingSessionRole.RECOVERY;
            default -> TrainingSessionRole.ENDURANCE;
        };
    }
}
