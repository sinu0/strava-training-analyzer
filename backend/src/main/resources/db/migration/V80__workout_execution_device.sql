-- The browser that holds the active workout: shown to the rider, who can take the workout over or end it elsewhere.
-- NULL = no player has claimed it yet (rows from before, or started and never opened).
ALTER TABLE workout_executions
    ADD COLUMN device_id      VARCHAR(64),
    ADD COLUMN device_name    VARCHAR(80),
    ADD COLUMN device_seen_at TIMESTAMPTZ;
