package pl.strava.analizator.segments.adapters.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.segments.domain.SegmentEffort;
import pl.strava.analizator.segments.adapters.persistence.SegmentActivityImportEntity;
import pl.strava.analizator.segments.adapters.persistence.SegmentEffortEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.ActivityJpaRepository;
import pl.strava.analizator.segments.adapters.persistence.SegmentActivityImportJpaRepository;
import pl.strava.analizator.segments.adapters.persistence.SegmentEffortJpaRepository;
import pl.strava.analizator.segments.adapters.persistence.SegmentJpaRepository;

@ExtendWith(MockitoExtension.class)
class SegmentRepositoryAdapterTest {
    @Mock SegmentJpaRepository segments;
    @Mock SegmentEffortJpaRepository efforts;
    @Mock SegmentActivityImportJpaRepository imports;
    @Mock ActivityJpaRepository activities;

    @Test
    void externalEffortIdMakesRepeatedImportAnUpdate() {
        UUID persistedId = UUID.randomUUID();
        SegmentEffortEntity existing = SegmentEffortEntity.builder().id(persistedId).externalId(99L)
                .createdAt(Instant.parse("2026-01-01T00:00:00Z")).build();
        when(efforts.findByExternalId(99L)).thenReturn(Optional.of(existing));
        when(efforts.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var adapter = new SegmentRepositoryAdapter(segments, efforts, imports, activities);

        adapter.saveEffort(SegmentEffort.builder().externalId(99L).segmentId(7L).activityId(UUID.randomUUID())
                .startedAt(OffsetDateTime.parse("2026-09-01T10:00:00Z")).startIndex(3).build());

        ArgumentCaptor<SegmentEffortEntity> saved = ArgumentCaptor.forClass(SegmentEffortEntity.class);
        org.mockito.Mockito.verify(efforts).save(saved.capture());
        assertThat(saved.getValue().getId()).isEqualTo(persistedId);
        assertThat(saved.getValue().getCreatedAt()).isEqualTo(existing.getCreatedAt());
    }

    @Test
    void newStravaIdForTheSameSliceUpdatesTheStoredEffort() {
        UUID activityId = UUID.randomUUID();
        SegmentEffortEntity existing = SegmentEffortEntity.builder().id(UUID.randomUUID()).externalId(99L).build();
        when(efforts.findByExternalId(100L)).thenReturn(Optional.empty());
        when(efforts.findByActivityIdAndSegmentIdAndStartIndex(activityId, 7L, 3)).thenReturn(Optional.of(existing));
        when(efforts.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var adapter = new SegmentRepositoryAdapter(segments, efforts, imports, activities);

        SegmentEffort saved = adapter.saveEffort(SegmentEffort.builder().externalId(100L).segmentId(7L)
                .activityId(activityId).startIndex(3).build());

        assertThat(saved.getId()).isEqualTo(existing.getId());
        assertThat(saved.getExternalId()).isEqualTo(100L);
    }

    @Test
    void activityCapabilityPreservesUnavailableState() {
        UUID activityId = UUID.randomUUID();
        when(imports.findById(activityId)).thenReturn(Optional.of(SegmentActivityImportEntity.builder()
                .activityId(activityId).capability("UNAVAILABLE").effortCount(0).build()));
        var adapter = new SegmentRepositoryAdapter(segments, efforts, imports, activities);

        assertThat(adapter.findActivityScanCapability(activityId)).contains("UNAVAILABLE");
    }
}
