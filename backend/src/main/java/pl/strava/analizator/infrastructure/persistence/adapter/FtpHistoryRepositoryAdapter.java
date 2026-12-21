package pl.strava.analizator.infrastructure.persistence.adapter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.port.FtpHistoryRepository;
import pl.strava.analizator.infrastructure.persistence.entity.FtpHistoryEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.FtpHistoryJpaRepository;

/** The V8 column {@code test_date} holds the day the FTP is valid from. */
@Component
@RequiredArgsConstructor
public class FtpHistoryRepositoryAdapter implements FtpHistoryRepository {

    private final FtpHistoryJpaRepository jpaRepository;

    @Override
    public Optional<Short> findFtpOn(LocalDate date) {
        return jpaRepository.findFirstByTestDateLessThanEqualOrderByTestDateDescCreatedAtDesc(date)
                .map(FtpHistoryEntity::getFtpWatts);
    }

    @Override
    public boolean isEmpty() {
        return jpaRepository.count() == 0;
    }

    @Override
    @Transactional
    public void saveForDay(LocalDate validFrom, short ftpWatts, String source) {
        FtpHistoryEntity row = jpaRepository.findFirstByTestDate(validFrom)
                .orElseGet(() -> FtpHistoryEntity.builder().testDate(validFrom).build());
        row.setFtpWatts(ftpWatts);
        row.setSource(source);
        row.setCreatedAt(Instant.now());
        jpaRepository.save(row);
    }
}
