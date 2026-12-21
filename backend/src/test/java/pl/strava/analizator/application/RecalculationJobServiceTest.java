package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.domain.model.ProcessingJob;
import pl.strava.analizator.domain.port.ProcessingJobRepository;

class RecalculationJobServiceTest {

    private final ProcessingJobRepository jobs = mock(ProcessingJobRepository.class);
    private final RecalculationJobRunner runner = mock(RecalculationJobRunner.class);
    private final RecalculationJobService service = new RecalculationJobService(jobs, runner);

    @Test
    void startsARecalculation() {
        UUID id = UUID.randomUUID();
        when(jobs.save(any())).thenAnswer(call -> call.<ProcessingJob>getArgument(0).toBuilder().id(id).build());

        assertThat(service.create().getStatus()).isEqualTo("QUEUED");

        verify(runner).start(id);
    }

    @Test
    void returnsTheRunningRecalculationInsteadOfStartingASecondOne() {
        ProcessingJob active = ProcessingJob.builder().id(UUID.randomUUID()).build();
        when(jobs.findActive("RECALCULATION")).thenReturn(Optional.of(active));

        assertThat(service.create()).isSameAs(active);

        verify(runner, never()).start(any());
    }

    @Test
    void isRefusedWhileAnImportRuns() {
        when(jobs.existsActive("IMPORT")).thenReturn(true);

        assertThatThrownBy(service::create).isInstanceOf(IllegalStateException.class).hasMessageContaining("import is running");

        verify(jobs, never()).save(any());
    }
}
