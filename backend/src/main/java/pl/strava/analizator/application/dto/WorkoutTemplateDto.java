package pl.strava.analizator.application.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import pl.strava.analizator.domain.i18n.Lang;
import pl.strava.analizator.domain.model.WorkoutStep;
import pl.strava.analizator.domain.model.WorkoutTemplate;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WorkoutTemplateDto {
    /** The built-in workouts are stored in Polish (V26). */
    private static final Map<String, String> BUILT_IN_ENGLISH = Map.ofEntries(
            Map.entry("Regeneracja", "Recovery"),
            Map.entry("Lekki trening regeneracyjny na niskim tętnie i niskiej mocy.", "Easy recovery ride at low heart rate and low power."),
            Map.entry("Bazowy trening wytrzymałościowy w strefie Z2.", "Base endurance ride in zone Z2."),
            Map.entry("Długi trening wytrzymałościowy budujący bazę aerobową.", "Long endurance ride that builds the aerobic base."),
            Map.entry("Interwały tempo budujące wytrzymałość progową.", "Tempo intervals that build threshold endurance."),
            Map.entry("Interwały sweet spot — efektywne budowanie FTP.", "Sweet spot intervals: an efficient way to build FTP."),
            Map.entry("Interwały sweet spot z krótszymi blokami.", "Sweet spot intervals in shorter blocks."),
            Map.entry("Interwały progowe rozwijające FTP.", "Threshold intervals that raise FTP."),
            Map.entry("Interwały progowe z krótszymi blokami.", "Threshold intervals in shorter blocks."),
            Map.entry("Interwały VO2max rozwijające pułap tlenowy.", "VO2max intervals that raise aerobic capacity."),
            Map.entry("Interwały anaerobowe rozwijające moc beztlenową.", "Anaerobic intervals that build anaerobic power."),
            Map.entry("Interwały sprintowe rozwijające moc szczytową.", "Sprint intervals that build peak power."));

    private UUID id;
    private int revision;
    private String name;
    private String category;
    private String description;
    private BigDecimal targetTss;
    private int targetDurationMin;
    private int relativeEffort;
    private BigDecimal intensityFactor;
    private List<Map<String, Object>> steps;
    private String createdBy;
    private OffsetDateTime createdAt;

    public static WorkoutTemplateDto fromDomain(WorkoutTemplate t) {
        return WorkoutTemplateDto.builder()
                .id(t.getId())
                .revision(t.getRevision())
                .name(builtInText(t, t.getName()))
                .category(t.getCategory().name())
                .description(builtInText(t, t.getDescription()))
                .targetTss(t.getTargetTss())
                .targetDurationMin(t.getTargetDurationMin())
                .relativeEffort(t.getRelativeEffort())
                .intensityFactor(t.getIntensityFactor())
                .steps(t.getSteps().stream().map(WorkoutTemplateDto::stepToMap).toList())
                .createdBy(t.getCreatedBy())
                .createdAt(t.getCreatedAt())
                .build();
    }

    private static String builtInText(WorkoutTemplate t, String text) {
        return text != null && "system".equals(t.getCreatedBy()) ? Lang.of(text, BUILT_IN_ENGLISH.getOrDefault(text, text)) : text;
    }

    private static Map<String, Object> stepToMap(WorkoutStep step) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("type", step.getType());
        putIfNotNull(map, "name", step.getName());
        putIfNotNull(map, "instructions", step.getInstructions());
        putIfNotNull(map, "durationType", step.getDurationType());
        putIfNotNull(map, "durationSec", step.getDurationSec());
        putIfNotNull(map, "powerPctFtpLow", step.getPowerPctFtpLow());
        putIfNotNull(map, "powerPctFtpHigh", step.getPowerPctFtpHigh());
        putIfNotNull(map, "heartRateBpmLow", step.getHeartRateBpmLow());
        putIfNotNull(map, "heartRateBpmHigh", step.getHeartRateBpmHigh());
        putIfNotNull(map, "cadenceRpmLow", step.getCadenceRpmLow());
        putIfNotNull(map, "cadenceRpmHigh", step.getCadenceRpmHigh());
        putIfNotNull(map, "repeat", step.getRepeat());
        putIfNotNull(map, "onDurationSec", step.getOnDurationSec());
        putIfNotNull(map, "onPowerPctFtpLow", step.getOnPowerPctFtpLow());
        putIfNotNull(map, "onPowerPctFtpHigh", step.getOnPowerPctFtpHigh());
        putIfNotNull(map, "onHeartRateBpmLow", step.getOnHeartRateBpmLow());
        putIfNotNull(map, "onHeartRateBpmHigh", step.getOnHeartRateBpmHigh());
        putIfNotNull(map, "onCadenceRpmLow", step.getOnCadenceRpmLow());
        putIfNotNull(map, "onCadenceRpmHigh", step.getOnCadenceRpmHigh());
        putIfNotNull(map, "offDurationSec", step.getOffDurationSec());
        putIfNotNull(map, "offPowerPctFtpLow", step.getOffPowerPctFtpLow());
        putIfNotNull(map, "offPowerPctFtpHigh", step.getOffPowerPctFtpHigh());
        putIfNotNull(map, "offHeartRateBpmLow", step.getOffHeartRateBpmLow());
        putIfNotNull(map, "offHeartRateBpmHigh", step.getOffHeartRateBpmHigh());
        putIfNotNull(map, "offCadenceRpmLow", step.getOffCadenceRpmLow());
        putIfNotNull(map, "offCadenceRpmHigh", step.getOffCadenceRpmHigh());
        return map;
    }

    private static void putIfNotNull(Map<String, Object> map, String key, Object value) {
        if (value != null) {
            map.put(key, value);
        }
    }
}
