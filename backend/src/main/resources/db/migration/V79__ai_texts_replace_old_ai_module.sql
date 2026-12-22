-- The old AI module (predictions, ride notes, knowledge base, custom prompts, language/style settings) is gone.
-- The `vector` extension stays: V17 creates it on every new installation.
DROP TABLE ai_note_queue, ai_activity_notes, ai_predictions, ai_custom_prompts, ai_embeddings, ai_knowledge_documents, ai_settings;

-- One text per day or ride, kept until its facts, instructions or model change.
CREATE TABLE ai_texts (
    kind       VARCHAR(10)  NOT NULL,
    subject    VARCHAR(36)  NOT NULL, -- date or activity id
    input_hash CHAR(64)     NOT NULL,
    summary    TEXT         NOT NULL,
    points     TEXT[]       NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL,
    PRIMARY KEY (kind, subject)
);
