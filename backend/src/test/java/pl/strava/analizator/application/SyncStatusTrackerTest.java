package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import pl.strava.analizator.application.dto.SyncStatus;
import pl.strava.analizator.domain.model.SyncState;
import pl.strava.analizator.domain.port.SyncStateRepository;

class SyncStatusTrackerTest {

    private final SyncStateRepository syncStateRepository = mock(SyncStateRepository.class);
    private final SyncStatusTracker statusTracker = new SyncStatusTracker(syncStateRepository);

    @Test
    void startsIdle() {
        assertThat(statusTracker.current().getStatus()).isEqualTo("idle");
    }

    @Test
    void loadSyncStateFromDbMarksInterruptedSyncAsFailed() {
        Instant interruptedAt = Instant.parse("2026-08-16T02:49:18Z");
        SyncState interrupted = SyncState.builder()
                .id(1L)
                .status("in_progress")
                .lastSyncAt(interruptedAt)
                .importedTotal(2)
                .skippedTotal(1)
                .updatedAt(interruptedAt)
                .build();
        when(syncStateRepository.findFirst()).thenReturn(Optional.of(interrupted));

        statusTracker.loadSyncStateFromDb();

        assertThat(statusTracker.current().getStatus()).isEqualTo("failed");
        assertThat(statusTracker.current().getLastSyncAt()).isEqualTo(interruptedAt);
        assertThat(statusTracker.current().getImported()).isEqualTo(2);
        assertThat(statusTracker.current().getSkipped()).isEqualTo(1);
        verify(syncStateRepository).save(argThat(state ->
                state.getId().equals(1L)
                        && state.getStatus().equals("failed")
                        && state.getLastSyncAt().equals(interruptedAt)
                        && state.getUpdatedAt() != null));
    }

    @Test
    void expiredRateLimitIsRecoveredAsRetryableFailure() {
        Instant limitedAt = Instant.now().minusSeconds(120);
        SyncState expiredRateLimit = SyncState.builder()
                .id(1L)
                .status("rate_limited")
                .lastSyncAt(limitedAt)
                .importedTotal(48)
                .skippedTotal(545)
                .rateLimitResetsAt(Instant.now().minusSeconds(60))
                .updatedAt(limitedAt)
                .build();
        when(syncStateRepository.findFirst()).thenReturn(Optional.of(expiredRateLimit));

        statusTracker.loadSyncStateFromDb();

        assertThat(statusTracker.current().getStatus()).isEqualTo("failed");
        assertThat(statusTracker.current().getRateLimitResetsAt()).isNull();
        verify(syncStateRepository).save(argThat(state ->
                state.getStatus().equals("failed")
                        && state.getImportedTotal() == 48
                        && state.getSkippedTotal() == 545
                        && state.getRateLimitResetsAt() == null));
    }
}
