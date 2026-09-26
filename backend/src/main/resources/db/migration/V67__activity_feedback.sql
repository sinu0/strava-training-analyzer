-- Session RPE (Borg CR-10) after every activity (Foster 2001), plus optional leg freshness and note.
CREATE TABLE activity_feedback (
    activity_id UUID PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
    rpe SMALLINT NOT NULL CHECK (rpe BETWEEN 1 AND 10),
    legs SMALLINT CHECK (legs BETWEEN 1 AND 5),
    note TEXT,
    source VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (source IN ('USER', 'WORKOUT_PLAYER')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RPE is required only for activities from this date on, so the historic backlog is never forced.
CREATE TABLE feedback_settings (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    required_from DATE NOT NULL
);
