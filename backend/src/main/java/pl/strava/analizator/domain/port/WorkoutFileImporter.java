package pl.strava.analizator.domain.port;

import pl.strava.analizator.domain.model.ImportedWorkout;

public interface WorkoutFileImporter {

    /** Parses a Zwift .zwo file; throws {@link IllegalArgumentException} with a readable message for bad input. */
    ImportedWorkout decodeZwo(byte[] file);
}
