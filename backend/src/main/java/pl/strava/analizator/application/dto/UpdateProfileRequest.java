package pl.strava.analizator.application.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;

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
public class UpdateProfileRequest {

    private String name;

    // a ramp test of an untrained rider can give under 100 W
    @Min(50) @Max(500)
    private Short ftpWatts;

    @Min(100) @Max(220)
    private Short lthrBpm;

    @Min(120) @Max(250)
    private Short maxHrBpm;

    @Min(30) @Max(100)
    private Short restingHrBpm;

    // the column is DECIMAL(5,2): a larger value was a 500
    @Positive @DecimalMax("400")
    private BigDecimal weightKg;

    private LocalDate dateOfBirth;

    @Min(100) @Max(250)
    private Short heightCm;

    @jakarta.validation.constraints.Pattern(regexp = "MALE|FEMALE")
    private String sex;
}
