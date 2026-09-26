-- Historical weather per ride (Open-Meteo archive), used as form-model features.
CREATE TABLE activity_weather_history (
    activity_id UUID PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    hourly JSONB NOT NULL,
    source VARCHAR(40) NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One training + scoring run of the day-form model (walk-forward, ML sidecar).
CREATE TABLE ml_model_runs (
    id UUID PRIMARY KEY,
    model_kind VARCHAR(40) NOT NULL,
    model_version VARCHAR(80),
    status VARCHAR(20) NOT NULL CHECK (status IN ('RUNNING', 'COMPLETED', 'FAILED')),
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    training_fingerprint VARCHAR(64),
    row_count INTEGER NOT NULL DEFAULT 0,
    metrics JSONB,
    error_message TEXT
);

CREATE INDEX idx_ml_model_runs_kind_started ON ml_model_runs (model_kind, started_at DESC);

-- Residuals are log(actual) - log(expected): 0.03 ~ 3% better than expected.
CREATE TABLE segment_effort_form (
    effort_id UUID PRIMARY KEY REFERENCES segment_efforts(id) ON DELETE CASCADE,
    run_id UUID NOT NULL REFERENCES ml_model_runs(id) ON DELETE CASCADE,
    activity_id UUID NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    segment_id BIGINT NOT NULL,
    expected_speed_ms DOUBLE PRECISION,
    speed_residual DOUBLE PRECISION,
    expected_power_w DOUBLE PRECISION,
    power_residual DOUBLE PRECISION
);

CREATE INDEX idx_segment_effort_form_activity ON segment_effort_form (activity_id);

CREATE TABLE activity_form_scores (
    activity_id UUID PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    run_id UUID NOT NULL REFERENCES ml_model_runs(id) ON DELETE CASCADE,
    local_date DATE NOT NULL,
    form_index DOUBLE PRECISION,
    trend DOUBLE PRECISION,
    deviation DOUBLE PRECISION,
    z_score DOUBLE PRECISION,
    form_class VARCHAR(10) NOT NULL CHECK (form_class IN ('GOOD', 'NORMAL', 'BAD', 'UNKNOWN')),
    confidence DOUBLE PRECISION NOT NULL,
    weight DOUBLE PRECISION NOT NULL,
    effort_count INTEGER NOT NULL
);

CREATE INDEX idx_activity_form_scores_date ON activity_form_scores (local_date);

CREATE TABLE daily_form_scores (
    local_date DATE PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES ml_model_runs(id) ON DELETE CASCADE,
    form_index DOUBLE PRECISION,
    trend DOUBLE PRECISION,
    deviation DOUBLE PRECISION,
    z_score DOUBLE PRECISION,
    form_class VARCHAR(10) NOT NULL CHECK (form_class IN ('GOOD', 'NORMAL', 'BAD', 'UNKNOWN')),
    confidence DOUBLE PRECISION NOT NULL,
    activity_count INTEGER NOT NULL,
    effort_count INTEGER NOT NULL
);
