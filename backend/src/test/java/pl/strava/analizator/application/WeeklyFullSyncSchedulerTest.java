package pl.strava.analizator.application;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.AthleteProfile;
import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.AthleteProfileRepository;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

class WeeklyFullSyncSchedulerTest {

    private final ImportJobService jobs = mock(ImportJobService.class);
    private final ProcessingJobRepository repo = mock(ProcessingJobRepository.class);
    private final AthleteProfileRepository profiles = mock(AthleteProfileRepository.class);
    private final WeeklyFullSyncScheduler scheduler = new WeeklyFullSyncScheduler(jobs, repo, profiles);

    @Test
    void queuesAFullImportWhenNothingIsRunning() {
        when(profiles.findFirst()).thenReturn(Optional.of(AthleteProfile.builder().build()));
        when(repo.findUnfinished("IMPORT")).thenReturn(Optional.empty());

        scheduler.runFullSync();

        verify(jobs).create("FULL");
    }

    @Test
    void skipsWhenAnImportJobIsActive() {
        when(profiles.findFirst()).thenReturn(Optional.of(AthleteProfile.builder().build()));
        when(repo.findUnfinished("IMPORT")).thenReturn(Optional.of(ProcessingJob.builder().build()));

        scheduler.runFullSync();

        verify(jobs, never()).create("FULL");
    }
}
