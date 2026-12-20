package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.EquipmentDto;
import pl.strava.analizator.application.dto.SaveEquipmentRequest;
import pl.strava.analizator.domain.equipment.Equipment;
import pl.strava.analizator.domain.equipment.EquipmentStatus;
import pl.strava.analizator.domain.equipment.EquipmentType;
import pl.strava.analizator.domain.port.EquipmentRepository;

@ExtendWith(MockitoExtension.class)
class EquipmentServiceTest {

    @Mock
    private EquipmentRepository equipmentRepository;

    @InjectMocks
    private EquipmentService service;

    private static Equipment item(String name, double km, Integer interval) {
        return Equipment.builder().id(UUID.randomUUID()).name(name).type(EquipmentType.CHAIN)
                .totalKm(km).replacementIntervalKm(interval).status(EquipmentStatus.ACTIVE).build();
    }

    @Test
    void getAllSortsByKmDescendingAndComputesUsagePercent() {
        when(equipmentRepository.findAll()).thenReturn(List.of(
                item("low", 100, 0), item("high", 1500, 3000), item("none", 50, null)));

        List<EquipmentDto> all = service.getAll();

        assertThat(all).extracting(EquipmentDto::getName).containsExactly("high", "low", "none");
        assertThat(all.get(0).getUsagePercent()).isEqualTo(50.0); // 1500 / 3000
        assertThat(all.get(1).getUsagePercent()).isZero(); // interval 0 -> no division
        assertThat(all.get(2).getUsagePercent()).isZero(); // no interval
    }

    @Test
    void getByIdReturnsNullWhenMissing() {
        UUID id = UUID.randomUUID();
        when(equipmentRepository.findById(id)).thenReturn(Optional.empty());

        assertThat(service.getById(id)).isNull();
    }

    @Test
    void saveParsesTypeCaseInsensitivelyDefaultsKmAndActivates() {
        when(equipmentRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        EquipmentDto dto = service.save(SaveEquipmentRequest.builder().name("Chain").type("chain").build());

        ArgumentCaptor<Equipment> cap = ArgumentCaptor.forClass(Equipment.class);
        verify(equipmentRepository).save(cap.capture());
        assertThat(cap.getValue().getType()).isEqualTo(EquipmentType.CHAIN);
        assertThat(cap.getValue().getTotalKm()).isZero();
        assertThat(dto.getStatus()).isEqualTo("ACTIVE");
        assertThat(dto.getType()).isEqualTo("CHAIN");
    }

    @Test
    void saveRejectsUnknownType() {
        assertThatThrownBy(() -> service.save(SaveEquipmentRequest.builder().name("x").type("nope").build()))
                .isInstanceOf(IllegalArgumentException.class);
        verify(equipmentRepository, never()).save(any());
    }

    @Test
    void updateKeepsStatusCreatedAtAndKmWhenRequestHasNone() {
        UUID id = UUID.randomUUID();
        Instant created = Instant.parse("2024-01-01T00:00:00Z");
        Equipment existing = Equipment.builder().id(id).name("old").type(EquipmentType.TIRE).totalKm(420)
                .status(EquipmentStatus.RETIRED).createdAt(created).build();
        when(equipmentRepository.findById(id)).thenReturn(Optional.of(existing));
        when(equipmentRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        EquipmentDto dto = service.update(id, SaveEquipmentRequest.builder().name("new").type("TIRE").build());

        assertThat(dto.getName()).isEqualTo("new");
        assertThat(dto.getTotalKm()).isEqualTo(420.0);
        assertThat(dto.getStatus()).isEqualTo("RETIRED");
        assertThat(dto.getCreatedAt()).isEqualTo(created);
    }

    @Test
    void updateMissingReturnsNullWithoutSaving() {
        UUID id = UUID.randomUUID();
        when(equipmentRepository.findById(id)).thenReturn(Optional.empty());

        assertThat(service.update(id, SaveEquipmentRequest.builder().type("TIRE").build())).isNull();
        verify(equipmentRepository, never()).save(any());
    }
}
