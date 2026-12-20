package pl.strava.analizator.application;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;

class ProcessingJobRetrySchedulerTest {

    @Test
    void scheduledTickResumesDueImports() {
        ImportJobService importJobs = mock(ImportJobService.class);

        new ProcessingJobRetryScheduler(importJobs, mock(StravaSyncService.class)).resumeDueImports();

        verify(importJobs).retryDueJobs();
    }

    @Test
    void autoSyncTickQueuesARecentImportWhenNewRidesAreDue() {
        ImportJobService importJobs = mock(ImportJobService.class);
        StravaSyncService sync = mock(StravaSyncService.class);
        when(sync.newActivitiesDue()).thenReturn(true);

        new ProcessingJobRetryScheduler(importJobs, sync).autoSyncRecent();

        verify(importJobs).create("RECENT");
    }

    @Test
    void autoSyncTickDoesNothingWithoutNewRides() {
        ImportJobService importJobs = mock(ImportJobService.class);
        StravaSyncService sync = mock(StravaSyncService.class);

        new ProcessingJobRetryScheduler(importJobs, sync).autoSyncRecent();

        verify(importJobs, never()).create("RECENT");
    }
}
