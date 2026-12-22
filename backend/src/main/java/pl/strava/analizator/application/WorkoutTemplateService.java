package pl.strava.analizator.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.WorkoutTemplateDto;
import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.ImportedWorkout;
import pl.strava.analizator.domain.model.WorkoutCategory;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;
import pl.strava.analizator.domain.port.WorkoutFileImporter;
import pl.strava.analizator.domain.port.WorkoutTemplateRepository;

@Service
@RequiredArgsConstructor
public class WorkoutTemplateService {

    static final int MAX_IMPORT_BYTES = 256 * 1024;
    /** Upper IF bounds for categories; anything above the last is VO2MAX. */
    private static final double[] CATEGORY_IF_LIMITS = {0.60, 0.76, 0.88, 0.94, 1.05};
    private static final WorkoutCategory[] CATEGORIES = {WorkoutCategory.RECOVERY, WorkoutCategory.ENDURANCE,
            WorkoutCategory.TEMPO, WorkoutCategory.SWEET_SPOT, WorkoutCategory.THRESHOLD};
    /** Assumed level of open (free ride) steps when estimating IF. */
    private static final double OPEN_STEP_PCT = 60;

    private final WorkoutTemplateRepository repository;
    private final WorkoutFileImporter importer;

    public List<WorkoutTemplateDto> getAll() {
        return repository.findAll().stream()
                .map(WorkoutTemplateDto::fromDomain)
                .toList();
    }

    public List<WorkoutTemplateDto> getByCategory(String category) {
        WorkoutCategory cat = WorkoutCategory.valueOf(category);
        return repository.findByCategory(cat).stream()
                .map(WorkoutTemplateDto::fromDomain)
                .toList();
    }

    public void delete(UUID id) {
        repository.deleteById(id);
    }

    /** Imports a .zwo file as a new template; IF, TSS, duration and category are computed from the steps. */
    public WorkoutTemplateDto importZwo(byte[] file) {
        if (file.length == 0) {
            throw new IllegalArgumentException(Lang.of("Plik jest pusty.", "The file is empty."));
        }
        if (file.length > MAX_IMPORT_BYTES) {
            throw new IllegalArgumentException(Lang.of("Plik jest większy niż " + MAX_IMPORT_BYTES / 1024 + " KB.",
                    "The file is larger than " + MAX_IMPORT_BYTES / 1024 + " KB."));
        }
        ImportedWorkout workout = importer.decodeZwo(file);
        int[] profile = secondsProfile(workout.getSteps());
        if (profile.length == 0) {
            throw new IllegalArgumentException(Lang.of("Trening nie ma czasu trwania.", "The workout has no duration."));
        }
        double intensity = Math.pow(java.util.Arrays.stream(profile).mapToDouble(p -> Math.pow(p / 100.0, 4)).average().orElse(0), 0.25);
        double tss = profile.length / 3600.0 * intensity * intensity * 100;
        String name = workout.getName() == null ? "ZWO" : workout.getName();
        WorkoutTemplate template = WorkoutTemplate.builder()
                .name(name.length() > 100 ? name.substring(0, 100) : name)
                .revision(1)
                .category(categoryFor(intensity))
                .description(workout.getDescription())
                .targetTss(BigDecimal.valueOf(tss).setScale(1, RoundingMode.HALF_UP))
                .targetDurationMin((int) Math.round(profile.length / 60.0))
                .relativeEffort((int) Math.max(1, Math.min(10, Math.round(tss / 15)))) // seeds: TSS 25 -> 2, 65 -> 4
                .intensityFactor(BigDecimal.valueOf(intensity).setScale(3, RoundingMode.HALF_UP))
                .steps(workout.getSteps())
                .createdBy("import")
                .createdAt(OffsetDateTime.now(ZoneOffset.UTC))
                .build();
        return WorkoutTemplateDto.fromDomain(repository.save(template));
    }

    static WorkoutCategory categoryFor(double intensityFactor) {
        for (int i = 0; i < CATEGORY_IF_LIMITS.length; i++) {
            if (intensityFactor < CATEGORY_IF_LIMITS[i]) {
                return CATEGORIES[i];
            }
        }
        return WorkoutCategory.VO2MAX;
    }

    /** Target power (% FTP) for each second of the workout; ramps are linear. */
    /** TSS of the steps ridden as planned (normalized intensity over their seconds); null without a duration. */
    public static BigDecimal stepsTss(List<WorkoutStep> steps) {
        int[] profile = secondsProfile(steps);
        if (profile.length == 0) return null;
        double intensity = Math.pow(java.util.Arrays.stream(profile).mapToDouble(p -> Math.pow(p / 100.0, 4)).average().orElse(0), 0.25);
        return BigDecimal.valueOf(profile.length / 3600.0 * intensity * intensity * 100).setScale(1, RoundingMode.HALF_UP);
    }

    private static int[] secondsProfile(List<WorkoutStep> steps) {
        java.util.ArrayList<Integer> out = new java.util.ArrayList<>();
        for (WorkoutStep s : steps) {
            if (s.getRepeat() != null || s.getOnDurationSec() != null) {
                for (int r = 0; r < Math.max(1, orZero(s.getRepeat())); r++) {
                    append(out, s.getOnDurationSec(), s.getOnPowerPctFtpLow(), s.getOnPowerPctFtpHigh());
                    append(out, s.getOffDurationSec(), s.getOffPowerPctFtpLow(), s.getOffPowerPctFtpHigh());
                }
            } else {
                append(out, s.getDurationSec(), s.getPowerPctFtpLow(), s.getPowerPctFtpHigh());
            }
        }
        return out.stream().mapToInt(Integer::intValue).toArray();
    }

    private static void append(List<Integer> out, Integer durationSec, Integer low, Integer high) {
        int n = orZero(durationSec);
        double from = low != null ? low : high != null ? high : OPEN_STEP_PCT;
        double to = high != null ? high : from;
        for (int i = 0; i < n; i++) {
            out.add((int) Math.round(from + (to - from) * (i + 0.5) / n));
        }
    }

    private static int orZero(Integer v) {
        return v == null ? 0 : v;
    }
}
