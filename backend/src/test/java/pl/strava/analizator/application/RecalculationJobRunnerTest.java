package pl.strava.analizator.application;

import pl.strava.analizator.records.application.PersonalRecordService;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

class RecalculationJobRunnerTest {

    private final ProcessingJobRepository jobs = mock(ProcessingJobRepository.class);
    private final ActivityRecalculationService recalculation = mock(ActivityRecalculationService.class);
    private final DailyMetricsService daily = mock(DailyMetricsService.class);
    private final ActivityDataQualityService quality = mock(ActivityDataQualityService.class);
    private final PersonalRecordService records = mock(PersonalRecordService.class);
    private final RecalculationJobRunner runner = new RecalculationJobRunner(jobs, recalculation, daily, quality, records);

    @Test
    void failedActivitiesMakeTheJobFailedAfterTheDailyRebuild() {
        UUID id = UUID.randomUUID();
        when(jobs.findById(id)).thenReturn(Optional.of(ProcessingJob.builder().id(id).build()));
        when(jobs.save(any())).thenAnswer(i -> i.getArgument(0));
        when(recalculation.recalculateAllActivityMetrics()).thenReturn(2);

        runner.start(id);

        verify(daily).recalculateAll();
        verify(records).rebuildRecords();
        ArgumentCaptor<ProcessingJob> saved = ArgumentCaptor.forClass(ProcessingJob.class);
        verify(jobs, org.mockito.Mockito.atLeastOnce()).save(saved.capture());
        ProcessingJob last = saved.getAllValues().get(saved.getAllValues().size() - 1);
        assertThat(last.getStatus()).isEqualTo("FAILED");
        assertThat(last.getErrorMessage()).contains("2 activities failed");
    }
}
