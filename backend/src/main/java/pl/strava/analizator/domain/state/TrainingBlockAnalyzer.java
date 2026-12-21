package pl.strava.analizator.domain.state;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.function.Function;

/**
 * Which kind of training blocks went with rising fitness? Associations only, with honest bootstrap
 * intervals: a handful of blocks cannot prove cause (Gallo et al. 2023 on field data threats).
 */
public class TrainingBlockAnalyzer {

    public static final int MIN_BLOCKS = 6;
    static final int BOOTSTRAP = 2000;
    static final long SEED = 42;

    public List<BlockAssociation> associations(List<TrainingBlock> blocks) {
        List<TrainingBlock> usable = blocks.stream().filter(block -> block.powerAt80Change() != null).toList();
        List<BlockAssociation> result = new ArrayList<>();
        result.add(association("cyclingHoursPerWeek", usable, TrainingBlock::cyclingHoursPerWeek));
        // a block with a ride day lacking TSS has unknown load: summing the rest made it look light
        result.add(association("tssPerWeek", usable.stream().filter(b -> b.tssPerWeek() != null).toList(), TrainingBlock::tssPerWeek));
        result.add(association("strengthSessionsPerWeek", usable, TrainingBlock::strengthSessionsPerWeek));
        result.add(association("meanIntensityFactor", usable.stream().filter(b -> b.meanIntensityFactor() != null).toList(),
                TrainingBlock::meanIntensityFactor));
        return result;
    }

    private static BlockAssociation association(String name, List<TrainingBlock> blocks,
                                                Function<TrainingBlock, Double> feature) {
        int n = blocks.size();
        if (n < MIN_BLOCKS) {
            return new BlockAssociation(name, null, null, null, n);
        }
        double[] x = blocks.stream().mapToDouble(block -> feature.apply(block)).toArray();
        double[] y = blocks.stream().mapToDouble(TrainingBlock::powerAt80Change).toArray();
        Double rho = spearman(x, y);
        Random random = new Random(SEED);
        List<Double> samples = new ArrayList<>();
        for (int b = 0; b < BOOTSTRAP; b++) {
            double[] bx = new double[n];
            double[] by = new double[n];
            for (int i = 0; i < n; i++) {
                int pick = random.nextInt(n);
                bx[i] = x[pick];
                by[i] = y[pick];
            }
            Double value = spearman(bx, by);
            if (value != null) {
                samples.add(value);
            }
        }
        samples.sort(Double::compare);
        Double low = samples.isEmpty() ? null : samples.get((int) Math.floor(0.025 * (samples.size() - 1)));
        Double high = samples.isEmpty() ? null : samples.get((int) Math.ceil(0.975 * (samples.size() - 1)));
        return new BlockAssociation(name, round(rho), round(low), round(high), n);
    }

    static Double spearman(double[] x, double[] y) {
        double[] rx = ranks(x);
        double[] ry = ranks(y);
        double mx = Arrays.stream(rx).average().orElse(0);
        double my = Arrays.stream(ry).average().orElse(0);
        double sxy = 0;
        double sxx = 0;
        double syy = 0;
        for (int i = 0; i < rx.length; i++) {
            sxy += (rx[i] - mx) * (ry[i] - my);
            sxx += Math.pow(rx[i] - mx, 2);
            syy += Math.pow(ry[i] - my, 2);
        }
        return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
    }

    /** Average ranks (ties share their mean rank). */
    static double[] ranks(double[] values) {
        Integer[] order = new Integer[values.length];
        for (int i = 0; i < order.length; i++) {
            order[i] = i;
        }
        Arrays.sort(order, (a, b) -> Double.compare(values[a], values[b]));
        double[] ranks = new double[values.length];
        int i = 0;
        while (i < order.length) {
            int j = i;
            while (j + 1 < order.length && values[order[j + 1]] == values[order[i]]) {
                j++;
            }
            double rank = (i + j) / 2.0 + 1;
            for (int k = i; k <= j; k++) {
                ranks[order[k]] = rank;
            }
            i = j + 1;
        }
        return ranks;
    }

    private static Double round(Double value) {
        return value == null ? null : Math.round(value * 100) / 100.0;
    }
}
