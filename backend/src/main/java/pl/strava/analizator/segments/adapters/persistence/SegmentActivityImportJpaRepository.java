package pl.strava.analizator.segments.adapters.persistence;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import pl.strava.analizator.segments.adapters.persistence.SegmentActivityImportEntity;

public interface SegmentActivityImportJpaRepository extends JpaRepository<SegmentActivityImportEntity, UUID> {}
