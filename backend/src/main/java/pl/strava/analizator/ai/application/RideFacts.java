package pl.strava.analizator.ai.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.domain.Facts;
import pl.strava.analizator.ai.domain.Judgements;
import pl.strava.analizator.ai.domain.PolishNames;
import pl.strava.analizator.application.ActivityLoadService;
import pl.strava.analizator.application.ActivityNotFoundException;
import pl.strava.analizator.domain.metrics.MetricNames;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.model.ActivityTrainingEffect;
import pl.strava.analizator.domain.model.SportTypes;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.ActivityTrainingEffectRepository;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.form.domain.port.FormScoreRepository;

/** Facts for one finished ride, next to the athlete's usual rides from the 60 days before it. No name, no route. */
@Component
@RequiredArgsConstructor
public class RideFacts {

    private static final int USUAL_DAYS = 60;

    private final ActivityReadRepository activities;
    private final ActivityMetricRepository metrics;
    private final ActivityTrainingEffectRepository effects;
    private final HrModelRepository hrModel;
    private final FormScoreRepository forms;
    private final Clock clock;

    /** Empty for anything that is not a bike ride. */
    public Optional<String> of(UUID id) {
        ActivityCoreView ride = activities.findCoreById(id)
                .orElseThrow(() -> new ActivityNotFoundException("Activity not found: " + id));
        if (!SportTypes.isCycling(ride.getSportType())) {
            return Optional.empty();
        }
        boolean power = Boolean.TRUE.equals(ride.getDeviceWatts());
        Double minutes = minutes(ride.getMovingTimeSec());
        BigDecimal tss = new ActivityLoadService(metrics).getCoreLoads(List.of(ride)).get(id);
        Double intensity = power ? metric(id, "intensity_factor") : null;
        Double variability = power ? metric(id, "variability_index") : null;
        Double decoupling = Judgements.meaningfulDecoupling(metric(id, "aerobic_decoupling"), intensity, variability);
        Optional<ActivityTrainingEffect> effect = effects.findByActivityId(id);
        Usual usual = usual(ride);

        Facts facts = new Facts()
                .add("Data", ride.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate())
                .add("Trening w pomieszczeniu", ride.isIndoor() ? "tak" : "nie")
                .add("Główny efekt treningu", effect.map(ActivityTrainingEffect::getPrimaryBenefit).map(PolishNames::session).orElse(null))
                .add("Czas (min)", minutes, 0)
                .add("Dystans (km)", kilometres(ride.getDistanceM()), 1)
                .add("Przewyższenie (m)", ride.getElevationGainM(), 0)
                .add("Średnia prędkość (km/h)", ride.getAvgSpeedMs() == null ? null : ride.getAvgSpeedMs().doubleValue() * 3.6, 1)
                .add("TSS", tss, 0);
        if (power) {
            facts.section("Moc", section -> addPower(section, ride, intensity, variability, effect));
        }
        facts.section("Tętno", section -> section
                .add("Średnie tętno (bpm)", ride.getAvgHeartrate())
                .add("Maksymalne tętno (bpm)", ride.getMaxHeartrate())
                .add("Próg tętna LTHR (bpm)", detail(effect, "lthr")));
        Map<String, Object> zones = metrics.findJsonValue(id, MetricNames.TIME_IN_ZONES).orElse(Map.of());
        facts.section("Minuty w strefach tętna", section -> addZones(section, zones.get("hrZoneSeconds")));
        if (power) {
            facts.section("Minuty w strefach mocy", section -> addZones(section, zones.get("powerZoneSeconds")));
        }
        facts.section("Gotowe oceny", section -> section
                        .add("Ocena TSS względem typowych jazd", Judgements.againstUsual(tss == null ? null : tss.doubleValue(), usual.tss()))
                        .add("Ocena czasu względem typowych jazd", Judgements.againstUsual(minutes, usual.minutes()))
                        .add("Ocena intensywności (IF)", Judgements.intensity(intensity))
                        .add("Ocena wytrzymałości tlenowej (z rozjazdu tętna i mocy)", Judgements.endurance(decoupling)))
                .add("Rozjazd tętna i mocy (%)", decoupling, 1)
                .add("Spadek mocy pod koniec (%)", power ? metric(id, "power_fade") : null, 1)
                .add("Współczynnik efektywności", power ? metric(id, "efficiency_factor") : null, 2)
                .add("Efekt tlenowy (0-5)", effect.map(ActivityTrainingEffect::getAerobicTe).orElse(null), 1)
                .add("Efekt beztlenowy (0-5)", effect.map(ActivityTrainingEffect::getAnaerobicTe).orElse(null), 1)
                .add("Sugerowany czas regeneracji (h)", effect.map(ActivityTrainingEffect::getRecoveryTimeHours).orElse(null));
        hrModel.findRide(id).ifPresent(cost -> facts.add("Koszt sercowy tej jazdy (bpm)", cost.residualBpm(), 1));
        forms.findActivityScore(id).filter(form -> form.confidence() >= DayFacts.MIN_FORM_CONFIDENCE)
                .ifPresent(form -> facts.section("Forma dnia (prędkość na znanych odcinkach)", section -> section
                        .add("Ocena formy", PolishNames.formClass(form.formClass()))
                        .add("Indeks formy (%)", DayFacts.percent(form.formIndex()), 1)));
        facts.section("Typowe jazdy z ostatnich 60 dni (mediany)", usual::addTo);
        return Optional.of(facts.toString());
    }

    private void addPower(Facts facts, ActivityCoreView ride, Double intensity, Double variability, Optional<ActivityTrainingEffect> effect) {
        Object peaks = metrics.findJsonValue(ride.getId(), "peak_efforts").map(value -> value.get("power")).orElse(null);
        facts.add("Średnia moc (W)", ride.getAvgPowerW())
                .add("Moc znormalizowana NP (W)", metric(ride.getId(), "normalized_power"), 0)
                .add("Moc maksymalna (W)", ride.getMaxPowerW())
                .add("Współczynnik intensywności IF", intensity, 2)
                .add("Współczynnik zmienności VI", variability, 2)
                .add("FTP (W)", detail(effect, "ftp"));
        if (peaks instanceof Map<?, ?> best) {
            facts.add("Najlepsze 5 min (W)", (Number) best.get("5min"), 0).add("Najlepsze 20 min (W)", (Number) best.get("20min"), 0);
        }
    }

    private static void addZones(Facts facts, Object secondsByZone) {
        if (secondsByZone instanceof Map<?, ?> zones) {
            zones.forEach((zone, seconds) -> facts.add(String.valueOf(zone), minutes((Number) seconds), 0));
        }
    }

    private Usual usual(ActivityCoreView ride) {
        List<ActivityCoreView> before = activities.findCoresBetween(ride.getStartedAt().minusDays(USUAL_DAYS), ride.getStartedAt().minusSeconds(1)).stream()
                .filter(activity -> SportTypes.isCycling(activity.getSportType())).toList();
        Map<UUID, BigDecimal> loads = new ActivityLoadService(metrics).getCoreLoads(before);
        return new Usual(before.size(),
                median(before, activity -> minutes(activity.getMovingTimeSec())),
                median(before, activity -> kilometres(activity.getDistanceM())),
                median(before, activity -> loads.get(activity.getId())),
                median(before, activity -> Boolean.TRUE.equals(activity.getDeviceWatts()) ? activity.getAvgPowerW() : null),
                median(before, ActivityCoreView::getAvgHeartrate));
    }

    private Double metric(UUID id, String name) {
        return metrics.findNumericValue(id, name).map(BigDecimal::doubleValue).orElse(null);
    }

    /** The thresholds the ride was assessed with, not today's. */
    private static Object detail(Optional<ActivityTrainingEffect> effect, String name) {
        return effect.map(ActivityTrainingEffect::getDetails).map(details -> details.get(name)).orElse(null);
    }

    private static Double minutes(Number seconds) {
        return seconds == null ? null : seconds.doubleValue() / 60;
    }

    private static Double kilometres(BigDecimal metres) {
        return metres == null ? null : metres.doubleValue() / 1000;
    }

    private static Double median(List<ActivityCoreView> rides, Function<ActivityCoreView, Number> value) {
        double[] sorted = rides.stream().map(value).filter(Objects::nonNull).mapToDouble(Number::doubleValue).sorted().toArray();
        return sorted.length == 0 ? null : sorted[sorted.length / 2];
    }

    private record Usual(int rides, Double minutes, Double kilometres, Double tss, Double watts, Double heartRate) {

        void addTo(Facts facts) {
            if (rides > 0) {
                facts.add("Liczba jazd", rides).add("Czas (min)", minutes, 0).add("Dystans (km)", kilometres, 1)
                        .add("TSS", tss, 0).add("Średnia moc (W)", watts, 0).add("Średnie tętno (bpm)", heartRate, 0);
            }
        }
    }
}
