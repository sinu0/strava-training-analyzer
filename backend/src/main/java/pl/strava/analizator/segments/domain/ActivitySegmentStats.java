package pl.strava.analizator.segments.domain;

import java.util.UUID;

public record ActivitySegmentStats(UUID activityId, int segmentCount, int newRecordCount) {}
