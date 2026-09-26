-- Raw Strava metadata needed to tell virtual, trainer, commute and e-bike rides apart.
ALTER TABLE activities
    ADD COLUMN strava_sport_type VARCHAR(40),
    ADD COLUMN trainer BOOLEAN,
    ADD COLUMN commute BOOLEAN,
    ADD COLUMN device_name VARCHAR(120),
    ADD COLUMN metadata_refreshed_at TIMESTAMPTZ;

-- User-declared (or detected and confirmed) periods of sensor reliability.
-- ACTIVE periods apply; PROPOSED ones come from the calibration drift detector and wait for the user.
CREATE TABLE sensor_reliability_periods (
    id UUID PRIMARY KEY,
    sensor VARCHAR(10) NOT NULL CHECK (sensor IN ('POWER', 'HR')),
    valid_from DATE NOT NULL,
    valid_to DATE,
    trust VARCHAR(10) NOT NULL CHECK (trust IN ('TRUSTED', 'SUSPECT', 'UNTRUSTED')),
    strict BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PROPOSED', 'REJECTED')),
    source VARCHAR(10) NOT NULL DEFAULT 'USER' CHECK (source IN ('USER', 'DETECTED')),
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (valid_to IS NULL OR valid_to >= valid_from)
);

CREATE INDEX idx_sensor_reliability_periods_sensor ON sensor_reliability_periods (sensor, valid_from);

-- Explicit per-ride trust set by the user; wins over everything else.
CREATE TABLE activity_sensor_overrides (
    activity_id UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    sensor VARCHAR(10) NOT NULL CHECK (sensor IN ('POWER', 'HR')),
    trust VARCHAR(10) NOT NULL CHECK (trust IN ('TRUSTED', 'SUSPECT', 'UNTRUSTED')),
    note TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (activity_id, sensor)
);

-- Stream anomaly check per ride and sensor (only moving samples are judged).
CREATE TABLE activity_stream_quality (
    activity_id UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    sensor VARCHAR(10) NOT NULL CHECK (sensor IN ('POWER', 'HR')),
    checked_samples INTEGER NOT NULL,
    flagged_samples INTEGER NOT NULL,
    verdict VARCHAR(10) NOT NULL CHECK (verdict IN ('OK', 'UNTRUSTED', 'MISSING')),
    moving_seconds INTEGER,
    break_count INTEGER,
    detector_version VARCHAR(40) NOT NULL,
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (activity_id, sensor)
);

-- Measured / physics-modelled power on climbs (Martin et al. 1998).
CREATE TABLE activity_power_calibration (
    activity_id UUID PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    local_date DATE NOT NULL,
    ratio DOUBLE PRECISION,
    windows INTEGER NOT NULL,
    verdict VARCHAR(12) NOT NULL CHECK (verdict IN ('OK', 'OUT_OF_BAND', 'UNKNOWN')),
    system_mass_kg DOUBLE PRECISION,
    check_version VARCHAR(40) NOT NULL,
    assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_activity_power_calibration_date ON activity_power_calibration (local_date);

-- Form score v2: the first rides after a long break are compared with a fresh norm.
ALTER TABLE activity_form_scores ADD COLUMN after_break BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE daily_form_scores ADD COLUMN after_break BOOLEAN NOT NULL DEFAULT FALSE;
