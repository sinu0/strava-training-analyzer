package pl.strava.analizator.equipment.application;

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

import pl.strava.analizator.equipment.application.dto.EquipmentDto;
import pl.strava.analizator.equipment.application.dto.SaveEquipmentRequest;
import pl.strava.analizator.equipment.domain.Equipment;
import pl.strava.analizator.equipment.domain.EquipmentStatus;
import pl.strava.analizator.equipment.domain.EquipmentType;
import pl.strava.analizator.equipment.domain.port.EquipmentRepository;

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


}
