package pl.strava.analizator.equipment.application.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EquipmentDto {

    private UUID id;
    private String name;
    private String type;
    private String brand;
    private String model;
    private LocalDate purchaseDate;
    private BigDecimal purchasePrice;
    private Integer replacementIntervalKm;
    private double totalKm;
    private double usagePercent;
    private String status;
    private String notes;
    private Instant createdAt;
    private Instant updatedAt;
}
