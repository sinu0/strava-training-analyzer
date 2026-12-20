package pl.strava.analizator.infrastructure.persistence.adapter;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.domain.port.WeatherLocationRepository;
import pl.strava.analizator.domain.weather.WeatherLocation;
import pl.strava.analizator.infrastructure.persistence.entity.WeatherLocationEntity;
import pl.strava.analizator.infrastructure.persistence.jpa.WeatherLocationJpaRepository;

@Component
@RequiredArgsConstructor
public class WeatherLocationRepositoryAdapter implements WeatherLocationRepository {

    private final WeatherLocationJpaRepository jpa;

    @Override
    public List<WeatherLocation> findAllByName() {
        return jpa.findAllByOrderByNameAsc().stream().map(WeatherLocationRepositoryAdapter::toDomain).toList();
    }

    @Override
    public Optional<WeatherLocation> findByName(String name) {
        return jpa.findByName(name).map(WeatherLocationRepositoryAdapter::toDomain);
    }

    @Override
    public Optional<WeatherLocation> findActive() {
        return jpa.findByActiveTrue().map(WeatherLocationRepositoryAdapter::toDomain);
    }

    @Override
    public WeatherLocation save(WeatherLocation location) {
        WeatherLocationEntity entity = location.id() == null ? new WeatherLocationEntity()
                : jpa.findById(location.id()).orElseGet(WeatherLocationEntity::new);
        if (entity.getCreatedAt() == null) {
            entity.setCreatedAt(Instant.now());
        }
        entity.setName(location.name());
        entity.setLatitude(BigDecimal.valueOf(location.latitude()));
        entity.setLongitude(BigDecimal.valueOf(location.longitude()));
        entity.setActive(location.active());
        return toDomain(jpa.save(entity));
    }

    @Override
    public void delete(String name) {
        jpa.findByName(name).ifPresent(jpa::delete);
    }

    @Override
    @Transactional
    public void activateOnly(String name) {
        jpa.deactivateAll();
        jpa.findByName(name).ifPresent(entity -> {
            entity.setActive(true);
            jpa.save(entity);
        });
    }

    private static WeatherLocation toDomain(WeatherLocationEntity entity) {
        return new WeatherLocation(entity.getId(), entity.getName(), entity.getLatitude().doubleValue(),
                entity.getLongitude().doubleValue(), entity.isActive());
    }
}
