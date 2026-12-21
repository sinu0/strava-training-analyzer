package pl.strava.analizator.infrastructure.persistence.jpa;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import pl.strava.analizator.infrastructure.persistence.entity.FtpHistoryEntity;

public interface FtpHistoryJpaRepository extends JpaRepository<FtpHistoryEntity, UUID> {

    Optional<FtpHistoryEntity> findFirstByTestDateLessThanEqualOrderByTestDateDescCreatedAtDesc(LocalDate date);

    Optional<FtpHistoryEntity> findFirstByTestDate(LocalDate date);
}
