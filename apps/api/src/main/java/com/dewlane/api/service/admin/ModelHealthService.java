package com.dewlane.api.service.admin;

import com.dewlane.api.dto.admin.ModelHealth;
import com.dewlane.api.ml.MlClient;
import java.sql.Timestamp;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Gathers the Model Health page: AI server status, scorecards, saved scores, churn run, offer results. */
@Service
@RequiredArgsConstructor
public class ModelHealthService {

    private final MlClient ml;
    private final JdbcTemplate jdbc;
    private final ChurnService churn;
    private final RetentionService retention;

    public ModelHealth health() {
        Map<String, Object> h = ml.health().orElse(null);
        MlClient.Status st = ml.status();
        boolean loaded = h != null && Boolean.TRUE.equals(h.get("models_loaded"));
        String problem = h != null && h.get("problem") != null ? String.valueOf(h.get("problem")) : st.lastProblem();
        if (!st.configured()) problem = "ML_API_KEY is not set in .env, so the kitchen doesn't call the AI server.";
        else if (h == null && problem == null) problem = "The AI server didn't answer at " + st.url() + " (is pnpm dev:ml running?)";
        var server = new ModelHealth.Server(st.configured(), h != null, loaded, st.url(),
                text(h, "churn_model"), text(h, "recommender_model"), text(h, "data_as_of"),
                h != null && h.get("customers_scored") instanceof Number n ? n.intValue() : null,
                loaded ? null : problem, loaded ? null : st.lastProblemAt());
        Map<String, Object> metrics = loaded ? ml.modelMetrics().orElse(null) : null;
        return new ModelHealth(server, metrics, saved(), churn.summary(), retention.stats());
    }

    /** The newest value of every (model, metric) pair that `pnpm ml:train` recorded. */
    private List<ModelHealth.SavedMetric> saved() {
        return jdbc.query("""
                select m.model_name, m.model_version, m.metric, m.value, m.recorded_at from model_metrics m
                join (select model_name, metric, max(id) as id from model_metrics group by model_name, metric) newest
                  on newest.id = m.id
                order by m.model_name, m.metric
                """, (rs, i) -> {
            Timestamp at = rs.getTimestamp(5);
            return new ModelHealth.SavedMetric(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4),
                    at == null ? null : at.toInstant());
        });
    }

    private static String text(Map<String, Object> m, String key) {
        return m == null || m.get(key) == null ? null : String.valueOf(m.get(key));
    }
}
