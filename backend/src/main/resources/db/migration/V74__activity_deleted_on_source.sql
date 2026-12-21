-- A ride deleted on Strava stays as a row but is hidden from every read (see ActivityEntity @SQLRestriction).
ALTER TABLE activities ADD COLUMN deleted_on_source_at TIMESTAMPTZ;
