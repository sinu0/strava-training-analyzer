-- Whether the strict detector gave the verdict. It applies inside strict and proposed periods, so a period created,
-- confirmed or rejected later makes the verdicts of its days outdated. NULL (rows from before) = check once more.
ALTER TABLE activity_stream_quality ADD COLUMN strict BOOLEAN;
