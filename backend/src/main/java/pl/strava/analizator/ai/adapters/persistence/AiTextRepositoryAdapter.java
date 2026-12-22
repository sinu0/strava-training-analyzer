package pl.strava.analizator.ai.adapters.persistence;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import lombok.RequiredArgsConstructor;
import pl.strava.analizator.ai.domain.AiAnswer;
import pl.strava.analizator.ai.domain.AiText;
import pl.strava.analizator.ai.domain.AiTextKind;
import pl.strava.analizator.ai.domain.port.AiTextRepository;

@Repository
@RequiredArgsConstructor
public class AiTextRepositoryAdapter implements AiTextRepository {

    private final JdbcTemplate jdbc;

    @Override
    public Optional<AiText> find(AiTextKind kind, String subject) {
        return jdbc.query("SELECT * FROM ai_texts WHERE kind = ? AND subject = ?", this::map, kind.name(), subject).stream().findFirst();
    }

    @Override
    public void save(AiText text) {
        jdbc.update("""
                INSERT INTO ai_texts (kind, subject, input_hash, summary, points, created_at) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (kind, subject) DO UPDATE SET input_hash = EXCLUDED.input_hash, summary = EXCLUDED.summary,
                    points = EXCLUDED.points, created_at = EXCLUDED.created_at
                """, text.kind().name(), text.subject(), text.inputHash(), text.answer().summary(),
                text.answer().points().toArray(String[]::new), Timestamp.from(text.createdAt()));
    }

    private AiText map(ResultSet row, int index) throws SQLException {
        AiAnswer answer = new AiAnswer(row.getString("summary"), List.of((String[]) row.getArray("points").getArray()));
        return new AiText(AiTextKind.valueOf(row.getString("kind")), row.getString("subject"), row.getString("input_hash"),
                answer, row.getTimestamp("created_at").toInstant());
    }
}
