package pl.strava.analizator.domain.hrmodel;

/** Mean cardiac cost within a range of cumulative work ({@code toKj} null = open-ended). */
public record DurabilityBin(int fromKj, Integer toKj, double residualBpm, double minutes) {
}
