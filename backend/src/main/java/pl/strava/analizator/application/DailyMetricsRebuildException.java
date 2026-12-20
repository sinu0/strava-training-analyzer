package pl.strava.analizator.application;

/** The daily metrics (PMC, TSS, FTP) could not be rebuilt after an import, so the run must not report success. */
public class DailyMetricsRebuildException extends RuntimeException {

    public DailyMetricsRebuildException(Throwable cause) {
        super("Daily metrics rebuild failed: " + cause.getMessage(), cause);
    }
}
