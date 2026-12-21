package pl.strava.analizator.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

/** A workout read from an external file, before it becomes a template. */
@Getter
@AllArgsConstructor
public class ImportedWorkout {
    private final String name;
    private final String description;
    private final List<WorkoutStep> steps;
}
