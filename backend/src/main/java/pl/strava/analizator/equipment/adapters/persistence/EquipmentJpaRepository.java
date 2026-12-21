package pl.strava.analizator.equipment.adapters.persistence;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import pl.strava.analizator.equipment.adapters.persistence.EquipmentEntity;

public interface EquipmentJpaRepository extends JpaRepository<EquipmentEntity, UUID> {
}
