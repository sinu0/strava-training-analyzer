package pl.strava.analizator.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class TrainingSessionRoleResolverTest {

    @Test
    void fromPlan_returnsLongEnduranceForLongEnduranceRide() {
        TrainingPlan plan = TrainingPlan.builder()
                .id(UUID.randomUUID())
                .date(LocalDate.of(2025, 1, 6))
                .plannedType("ENDURANCE")
                .plannedDurationMin(150)
                .plannedTss(BigDecimal.valueOf(110))
                .status(TrainingPlanStatus.PLANNED)
                .createdAt(OffsetDateTime.now())
                .build();

        assertThat(TrainingSessionRoleResolver.fromPlan(plan)).isEqualTo(TrainingSessionRole.LONG_ENDURANCE);
    }

    @Test
    void matchesGoalFocus_treatsEnduranceAsSupportingLongEndurance() {
        assertThat(TrainingSessionRoleResolver.matchesGoalFocus(TrainingSessionRole.LONG_ENDURANCE, TrainingSessionRole.ENDURANCE))
                .isTrue();
        assertThat(TrainingSessionRoleResolver.matchesGoalFocus(TrainingSessionRole.THRESHOLD_QUALITY, TrainingSessionRole.ENDURANCE))
                .isFalse();
    }
}
