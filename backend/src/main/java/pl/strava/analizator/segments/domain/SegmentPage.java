package pl.strava.analizator.segments.domain;

import java.util.List;

public record SegmentPage(List<Segment> items, long total, int page, int size, int totalPages) {}
