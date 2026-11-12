-- Per-activity heatmap geometry cache; replaces the global grid-snapped segment table.
-- parts: [{"m": <matched>, "p": "<polyline, precision 1e6>"}]; matcher_version NULL = not map-matched yet.
CREATE TABLE heatmap_tracks (
    activity_id     UUID PRIMARY KEY REFERENCES activities (id) ON DELETE CASCADE,
    parts           JSONB       NOT NULL,
    matcher_version INTEGER,
    computed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TABLE IF EXISTS heatmap_segments;
