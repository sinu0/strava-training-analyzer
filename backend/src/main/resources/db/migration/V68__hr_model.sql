-- Rolling heart-rate model (de Leeuw et al. 2022): daily fitness markers from HR vs convolved power.
CREATE TABLE daily_hr_model (
    local_date DATE PRIMARY KEY,
    tau DOUBLE PRECISION NOT NULL,
    r2 DOUBLE PRECISION NOT NULL,
    rides INTEGER NOT NULL,
    trust_weight DOUBLE PRECISION NOT NULL,
    hr_at_150 DOUBLE PRECISION,
    hr_at_200 DOUBLE PRECISION,
    hr_at_250 DOUBLE PRECISION,
    p_lt1 DOUBLE PRECISION,
    p_lt2 DOUBLE PRECISION,
    p_at_80_hrmax DOUBLE PRECISION,
    p_at_90_hrmax DOUBLE PRECISION
);

-- Out-of-sample cardiac cost per ride (bpm vs the preceding weeks' model) and durability by work done.
CREATE TABLE activity_cardiac_cost (
    activity_id UUID PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    residual_bpm DOUBLE PRECISION,
    durability JSONB NOT NULL DEFAULT '[]'
);

CREATE TABLE hr_model_meta (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    model_version VARCHAR(40) NOT NULL,
    hr_max DOUBLE PRECISION,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
