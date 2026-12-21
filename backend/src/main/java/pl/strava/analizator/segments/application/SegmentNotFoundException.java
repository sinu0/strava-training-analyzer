package pl.strava.analizator.segments.application;

import pl.strava.analizator.application.NotFoundException;

public class SegmentNotFoundException extends NotFoundException {
    public SegmentNotFoundException(String message) { super(message); }
}
