package pl.strava.analizator.domain.port;

import pl.strava.analizator.domain.model.WorkoutTemplate;

public interface WorkoutFileExporter {

    byte[] encodeAsZwo(WorkoutTemplate template);

    /** FIT targets are % FTP; {@code ftpWatts} only adds watt hints to the step notes and may be null (unknown FTP). */
    byte[] encodeAsFit(WorkoutTemplate template, Integer ftpWatts);
}
