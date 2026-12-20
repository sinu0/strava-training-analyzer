package pl.strava.analizator.application;

@FunctionalInterface
public interface SyncProgressListener {
    void onStage(SyncStage stage);
}
