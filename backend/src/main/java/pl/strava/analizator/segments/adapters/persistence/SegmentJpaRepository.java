package pl.strava.analizator.segments.adapters.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import pl.strava.analizator.segments.adapters.persistence.SegmentEntity;

public interface SegmentJpaRepository extends JpaRepository<SegmentEntity, Long>, JpaSpecificationExecutor<SegmentEntity> {}
