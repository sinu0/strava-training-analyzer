package pl.strava.analizator.domain.hrmodel;

import java.util.List;
import java.util.UUID;

/**
 * Out-of-sample cardiac cost of one ride: mean HR minus the HR the preceding weeks' model expects for
 * the power actually ridden (bpm; negative = cheaper than usual). Null without an earlier model.
 */
public record RideCardiacCost(UUID activityId, Double residualBpm, List<DurabilityBin> durability) {
}
