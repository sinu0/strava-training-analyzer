package pl.strava.analizator.preferences.domain;

import pl.strava.analizator.domain.model.GoalType;
import pl.strava.analizator.domain.model.TrainingConstraint;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class TrainingPreferences {
    private GoalType goalType;
    private Double targetValue;
    private LocalDate deadline;
    @Builder.Default private Map<String, Integer> availableMinutes = Map.of();
    @Builder.Default private List<TrainingConstraint> constraints = List.of();
    @Builder.Default private String environment = "MIXED";
    private long revision;
}
