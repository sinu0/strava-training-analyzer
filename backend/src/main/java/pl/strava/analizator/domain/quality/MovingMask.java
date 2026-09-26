package pl.strava.analizator.domain.quality;

/**
 * Which stream samples were ridden (not stopped) and which are usable for physiological models.
 *
 * <p>A sample is moving when speed exceeds {@link #MIN_SPEED_MS} (or, without a speed stream, when
 * the rider pedals with power). A break is a stop or a recording gap longer than {@link #MAX_GAP_SEC}.
 * Heart rate lags power by ~40 s (de Leeuw et al. 2022), so the first {@link #RESUME_EXCLUSION_SEC}
 * after the start and after every break are moving but not usable.
 */
public final class MovingMask {

    public static final double MIN_SPEED_MS = 1.0;
    public static final int MAX_GAP_SEC = 10;
    public static final int RESUME_EXCLUSION_SEC = 90;

    private final boolean[] moving;
    private final boolean[] usable;
    private final boolean[] breakStart;
    private final int breakCount;
    private final int movingSeconds;

    private MovingMask(boolean[] moving, boolean[] usable, boolean[] breakStart, int breakCount, int movingSeconds) {
        this.moving = moving;
        this.usable = usable;
        this.breakStart = breakStart;
        this.breakCount = breakCount;
        this.movingSeconds = movingSeconds;
    }

    public static MovingMask of(int[] time, double[] velocity, int[] power, int[] cadence) {
        int length = time != null ? time.length : 0;
        boolean[] moving = new boolean[length];
        boolean[] usable = new boolean[length];
        boolean[] breakStart = new boolean[length];
        int breaks = 0;
        int movingSeconds = 0;
        int resumeAt = time != null && length > 0 ? time[0] : 0;
        boolean previousMoving = true;
        for (int i = 0; i < length; i++) {
            moving[i] = isMoving(i, velocity, power, cadence);
            boolean gap = i > 0 && time[i] - time[i - 1] > MAX_GAP_SEC;
            if (moving[i] && (gap || !previousMoving) && i > 0) {
                breakStart[i] = true;
                breaks++;
                resumeAt = time[i];
            }
            if (moving[i]) {
                movingSeconds += i == 0 || gap ? 1 : Math.max(0, time[i] - time[i - 1]);
            }
            usable[i] = moving[i] && time[i] - resumeAt >= RESUME_EXCLUSION_SEC;
            previousMoving = moving[i];
        }
        return new MovingMask(moving, usable, breakStart, breaks, movingSeconds);
    }

    private static boolean isMoving(int i, double[] velocity, int[] power, int[] cadence) {
        if (velocity != null && i < velocity.length) {
            return velocity[i] > MIN_SPEED_MS;
        }
        return power != null && cadence != null && i < power.length && i < cadence.length
                && power[i] > 0 && cadence[i] > 0;
    }

    public int length() {
        return moving.length;
    }

    public boolean isMoving(int index) {
        return index >= 0 && index < moving.length && moving[index];
    }

    /** Moving and far enough from the start or the last break for heart rate to have caught up. */
    public boolean isUsable(int index) {
        return index >= 0 && index < usable.length && usable[index];
    }

    public boolean isBreakStart(int index) {
        return index >= 0 && index < breakStart.length && breakStart[index];
    }

    public int breakCount() {
        return breakCount;
    }

    public int movingSeconds() {
        return movingSeconds;
    }

    /** True when every sample in [from, to] is moving and no break starts inside it. */
    public boolean isContinuous(int from, int to) {
        if (from < 0 || to >= moving.length || from > to) {
            return false;
        }
        for (int i = from; i <= to; i++) {
            if (!moving[i] || (i > from && breakStart[i])) {
                return false;
            }
        }
        return true;
    }
}
