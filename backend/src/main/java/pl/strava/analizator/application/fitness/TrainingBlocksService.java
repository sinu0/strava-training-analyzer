package pl.strava.analizator.application.fitness;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import pl.strava.analizator.domain.model.SportTypes;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import org.springframework.stereotype.Service;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.application.dto.BlockAssociationDto;
import pl.strava.analizator.application.dto.TrainingBlockDto;
import pl.strava.analizator.application.dto.TrainingBlocksDto;
import pl.strava.analizator.domain.hrmodel.HrModelDay;
import pl.strava.analizator.domain.model.ActivityCorePage;
import pl.strava.analizator.domain.model.ActivityCoreView;
import pl.strava.analizator.domain.port.ActivityMetricRepository;
import pl.strava.analizator.domain.port.ActivityReadRepository;
import pl.strava.analizator.domain.port.DailyMetricRepository;
import pl.strava.analizator.domain.port.HrModelRepository;
import pl.strava.analizator.domain.state.TrainingBlock;
import pl.strava.analizator.domain.state.TrainingBlockAnalyzer;
import pl.strava.analizator.domain.vo.DateRange;

/**
 * Six-week training blocks since the heart-rate model has trusted-meter windows, their load and the
 * change of power at 80% HRmax within each block, plus rank associations across blocks.
 */
@Service
@RequiredArgsConstructor
public class TrainingBlocksService {

    static final int BLOCK_DAYS = 42;
    static final int EDGE_DAYS = 21;
    static final int MIN_EDGE_POINTS = 2;
    private static final int PAGE_SIZE = 100;

    private final HrModelRepository hrModelRepository;
    private final DailyMetricRepository dailyMetricRepository;
    private final ActivityReadRepository activityReadRepository;
    private final ActivityMetricRepository metricRepository;
    private final Clock clock;

    public TrainingBlocksDto blocks() {
        LocalDate today = LocalDate.now(clock);
        List<HrModelDay> days = hrModelRepository.findDays(LocalDate.of(2000, 1, 1), today.plusDays(1)).stream()
                .filter(HrModelDay::reliable).filter(day -> day.trustWeight() >= 0.99).toList();
        if (days.isEmpty()) {
            return TrainingBlocksDto.builder().blockDays(BLOCK_DAYS).minBlocks(TrainingBlockAnalyzer.MIN_BLOCKS).build();
        }
        LocalDate start = days.get(0).date();
        Map<LocalDate, BigDecimal> tss = dailyMetricRepository.findNumericSeries("daily_tss", DateRange.of(start, today.plusDays(1)));
        List<ActivityCoreView> activities = activities(start, today);
        Map<UUID, BigDecimal> intensity = metricRepository.findNumericValues(activities.stream()
                .filter(activity -> Boolean.TRUE.equals(activity.getDeviceWatts())).map(ActivityCoreView::getId).toList(),
                "intensity_factor");

        List<TrainingBlock> blocks = new ArrayList<>();
        for (LocalDate from = start; !from.plusDays(BLOCK_DAYS).isAfter(today.plusDays(1)); from = from.plusDays(BLOCK_DAYS)) {
            LocalDate to = from.plusDays(BLOCK_DAYS);
            LocalDate blockFrom = from;
            double weeks = BLOCK_DAYS / 7.0;
            List<ActivityCoreView> inBlock = activities.stream().filter(activity -> inRange(localDate(activity), blockFrom, to)).toList();
            double cyclingHours = inBlock.stream().filter(TrainingBlocksService::isCycling)
                    .mapToDouble(activity -> activity.getMovingTimeSec() != null ? activity.getMovingTimeSec() / 3600.0 : 0).sum();
            long strength = inBlock.stream().filter(activity -> "strength".equals(activity.getSportType())).count();
            double blockTss = tss.entrySet().stream().filter(entry -> inRange(entry.getKey(), blockFrom, to))
                    .mapToDouble(entry -> entry.getValue().doubleValue()).sum();
            boolean tssUnknown = inBlock.stream().filter(TrainingBlocksService::isCycling)
                    .anyMatch(activity -> localDate(activity) != null && !tss.containsKey(localDate(activity)));
            double[] ifs = inBlock.stream().map(activity -> intensity.get(activity.getId())).filter(Objects::nonNull)
                    .mapToDouble(BigDecimal::doubleValue).toArray();
            blocks.add(new TrainingBlock(from, to.minusDays(1), cyclingHours / weeks, tssUnknown ? null : blockTss / weeks, strength / weeks,
                    ifs.length > 0 ? Arrays.stream(ifs).average().orElse(0) : null, change(days, from, to)));
        }
        List<BlockAssociationDto> associations = new TrainingBlockAnalyzer().associations(blocks).stream()
                .map(association -> BlockAssociationDto.builder().feature(association.feature()).rho(association.rho())
                        .ciLow(association.ciLow()).ciHigh(association.ciHigh()).blocks(association.blocks()).build())
                .toList();
        return TrainingBlocksDto.builder()
                .blockDays(BLOCK_DAYS)
                .minBlocks(TrainingBlockAnalyzer.MIN_BLOCKS)
                .blocks(blocks.stream().map(TrainingBlocksService::toDto).toList())
                .associations(associations)
                .build();
    }

    /** Mean power at 80% HRmax in the last three weeks minus the first three weeks of the block. */
    private static Double change(List<HrModelDay> days, LocalDate from, LocalDate to) {
        double[] first = days.stream().filter(day -> inRange(day.date(), from, from.plusDays(EDGE_DAYS)))
                .map(HrModelDay::pAt80HrMax).filter(Objects::nonNull).mapToDouble(Double::doubleValue).toArray();
        double[] last = days.stream().filter(day -> inRange(day.date(), to.minusDays(EDGE_DAYS), to))
                .map(HrModelDay::pAt80HrMax).filter(Objects::nonNull).mapToDouble(Double::doubleValue).toArray();
        if (first.length < MIN_EDGE_POINTS || last.length < MIN_EDGE_POINTS) {
            return null;
        }
        return Arrays.stream(last).average().orElse(0) - Arrays.stream(first).average().orElse(0);
    }

    private List<ActivityCoreView> activities(LocalDate from, LocalDate to) {
        List<ActivityCoreView> all = new ArrayList<>();
        OffsetDateTime start = from.atStartOfDay(clock.getZone()).toOffsetDateTime();
        OffsetDateTime end = to.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
        int page = 0;
        ActivityCorePage result;
        do {
            result = activityReadRepository.findSummaries(null, null, start, end, page++, PAGE_SIZE);
            result.items().stream().filter(item -> item.getStartedAt() != null).forEach(all::add);
        } while (page < result.totalPages());
        return all;
    }

    private LocalDate localDate(ActivityCoreView activity) {
        return activity.getStartedAt().atZoneSameInstant(clock.getZone()).toLocalDate();
    }

    private static boolean isCycling(ActivityCoreView activity) {
        return SportTypes.isCycling(activity.getSportType());
    }

    private static boolean inRange(LocalDate date, LocalDate from, LocalDate toExclusive) {
        return !date.isBefore(from) && date.isBefore(toExclusive);
    }

    private static TrainingBlockDto toDto(TrainingBlock block) {
        return TrainingBlockDto.builder()
                .from(block.from())
                .to(block.to())
                .cyclingHoursPerWeek(round(block.cyclingHoursPerWeek()))
                .tssPerWeek(block.tssPerWeek() == null ? null : round(block.tssPerWeek()))
                .strengthSessionsPerWeek(round(block.strengthSessionsPerWeek()))
                .meanIntensityFactor(block.meanIntensityFactor() != null ? Math.round(block.meanIntensityFactor() * 100) / 100.0 : null)
                .powerAt80Change(block.powerAt80Change() != null ? round(block.powerAt80Change()) : null)
                .build();
    }

    private static Double round(double value) {
        return Math.round(value * 10) / 10.0;
    }
}
