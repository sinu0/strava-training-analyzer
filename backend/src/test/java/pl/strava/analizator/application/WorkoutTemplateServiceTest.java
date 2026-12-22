package pl.strava.analizator.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import pl.strava.analizator.application.dto.WorkoutTemplateDto;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

@ExtendWith(MockitoExtension.class)
class WorkoutTemplateServiceTest {

    @Mock
    private WorkoutTemplateRepository repository;

    @Mock
    private pl.strava.analizator.domain.port.WorkoutFileImporter importer;

    @InjectMocks
    private WorkoutTemplateService service;

    @Test
    void getAllReturnsAllTemplates() {
        WorkoutTemplate t1 = buildTemplate("Regeneracja", WorkoutCategory.RECOVERY);
        WorkoutTemplate t2 = buildTemplate("Endurance Base", WorkoutCategory.ENDURANCE);
        when(repository.findAll()).thenReturn(List.of(t1, t2));

        List<WorkoutTemplateDto> result = service.getAll();

        assertThat(result).hasSize(2);
        assertThat(result.get(0).getName()).isEqualTo("Regeneracja");
        assertThat(result.get(1).getName()).isEqualTo("Endurance Base");
    }

    @Test
    void getByCategoryFiltersCorrectly() {
        WorkoutTemplate t1 = buildTemplate("Threshold 2×15", WorkoutCategory.THRESHOLD);
        when(repository.findByCategory(WorkoutCategory.THRESHOLD)).thenReturn(List.of(t1));

        List<WorkoutTemplateDto> result = service.getByCategory("THRESHOLD");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getCategory()).isEqualTo("THRESHOLD");
    }

    @Test
    void everyBuiltInWorkoutReadsInEnglishAndOwnOnesStayAsWritten() throws Exception {
        String seed = new String(getClass().getResourceAsStream("/db/migration/V26__seed_workout_templates.sql").readAllBytes(),
                StandardCharsets.UTF_8);
        List<String> descriptions = Pattern.compile("(?m)^ +'[^']+', '[A-Z0-9_]+', '([^']+)'").matcher(seed)
                .results().map(match -> match.group(1)).toList();
        assertThat(descriptions).hasSize(11);
        Lang.use("en");
        try {
            for (String description : descriptions) {
                assertThat(WorkoutTemplateDto.fromDomain(described("system", description)).getDescription()).isNotEqualTo(description);
                assertThat(WorkoutTemplateDto.fromDomain(described("import", description)).getDescription()).isEqualTo(description);
            }
            assertThat(WorkoutTemplateDto.fromDomain(described("system", null)).getName()).isEqualTo("Recovery");
        } finally {
            Lang.clear();
        }
    }

    private static WorkoutTemplate described(String createdBy, String description) {
        return WorkoutTemplate.builder().id(UUID.randomUUID()).name("Regeneracja").category(WorkoutCategory.RECOVERY)
                .description(description).steps(List.of()).createdBy(createdBy).build();
    }

    @Test
    void deleteCallsPort() {
        UUID id = UUID.randomUUID();

        service.delete(id);

        verify(repository).deleteById(id);
    }

    private WorkoutTemplate buildTemplate(String name, WorkoutCategory category) {
        return buildTemplateWithId(UUID.randomUUID(), name, category);
    }

    private WorkoutTemplate buildTemplateWithId(UUID id, String name, WorkoutCategory category) {
        return WorkoutTemplate.builder()
                .id(id)
                .name(name)
                .category(category)
                .description("Test description")
                .targetTss(BigDecimal.valueOf(80))
                .targetDurationMin(60)
                .relativeEffort(7)
                .intensityFactor(BigDecimal.valueOf(0.88))
                .steps(List.of(
                        WorkoutStep.builder()
                                .type("warmup")
                                .durationSec(600)
                                .powerPctFtpLow(50)
                                .powerPctFtpHigh(65)
                                .build()
                ))
                .createdBy("system")
                .createdAt(OffsetDateTime.now())
                .build();
    }

    @Test
    void importZwoComputesIntensityTssDurationAndCategory() {
        // 1 h at 80 % FTP: IF 0.8, TSS 64
        var imported = new pl.strava.analizator.domain.model.ImportedWorkout("Steady", null, List.of(
                WorkoutStep.builder().type("steady").durationSec(3600).powerPctFtpLow(80).powerPctFtpHigh(80).build()));
        when(importer.decodeZwo(any())).thenReturn(imported);
        when(repository.save(any())).thenAnswer(i -> i.getArgument(0));

        WorkoutTemplateDto dto = service.importZwo(new byte[] {1});

        assertThat(dto.getIntensityFactor()).isEqualByComparingTo("0.800");
        assertThat(dto.getTargetTss()).isEqualByComparingTo("64.0");
        assertThat(dto.getTargetDurationMin()).isEqualTo(60);
        assertThat(dto.getCategory()).isEqualTo("TEMPO");
        assertThat(dto.getRelativeEffort()).isEqualTo(4);
        assertThat(dto.getCreatedBy()).isEqualTo("import");
    }

    @Test
    void importZwoExpandsIntervalRepeats() {
        var imported = new pl.strava.analizator.domain.model.ImportedWorkout("I", null, List.of(
                WorkoutStep.builder().type("interval").repeat(2).onDurationSec(60).onPowerPctFtpHigh(100)
                        .offDurationSec(60).offPowerPctFtpHigh(50).build()));
        when(importer.decodeZwo(any())).thenReturn(imported);
        when(repository.save(any())).thenAnswer(i -> i.getArgument(0));

        assertThat(service.importZwo(new byte[] {1}).getTargetDurationMin()).isEqualTo(4);
    }

    @Test
    void importZwoRejectsEmptyAndOversizedFiles() {
        assertThatThrownBy(() -> service.importZwo(new byte[0])).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.importZwo(new byte[WorkoutTemplateService.MAX_IMPORT_BYTES + 1]))
                .hasMessageContaining("256 KB");
    }

    @Test
    void categoryFollowsIntensityThresholds() {
        assertThat(WorkoutTemplateService.categoryFor(0.55)).isEqualTo(WorkoutCategory.RECOVERY);
        assertThat(WorkoutTemplateService.categoryFor(0.70)).isEqualTo(WorkoutCategory.ENDURANCE);
        assertThat(WorkoutTemplateService.categoryFor(0.90)).isEqualTo(WorkoutCategory.SWEET_SPOT);
        assertThat(WorkoutTemplateService.categoryFor(1.00)).isEqualTo(WorkoutCategory.THRESHOLD);
        assertThat(WorkoutTemplateService.categoryFor(1.10)).isEqualTo(WorkoutCategory.VO2MAX);
    }
}
