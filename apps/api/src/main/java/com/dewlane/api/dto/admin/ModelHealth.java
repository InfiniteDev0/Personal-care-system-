package com.dewlane.api.dto.admin;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Everything the admin "Model Health" page shows.
 *   server   is the AI server reachable, which models it runs, what went wrong last
 *   metrics  the full scorecards from the AI server (metrics.json, snake_case keys), null if it is off
 *   saved    the latest scores kept in MySQL model_metrics: still there when the AI server is off
 *   churn    the latest scoring run;  offers  did the retention discounts work?
 *   history  the last training runs from model_metrics, newest first (one row per `pnpm ml:train` or Retrain)
 */
public record ModelHealth(Server server, Map<String, Object> metrics, List<SavedMetric> saved, ChurnSummary churn,
        OfferStats offers, List<TrainingRun> history) {

    public record Server(boolean configured, boolean reachable, boolean modelsLoaded, String url, String churnModel,
            String recommenderModel, String dataAsOf, Integer customersScored, String problem, Instant lastProblemAt) {
    }

    public record SavedMetric(String model, String version, String metric, BigDecimal value, Instant recordedAt) {
    }

    /** One training run: its time and each model's scores (metric -> value). */
    public record TrainingRun(Instant at, String churnVersion, Map<String, BigDecimal> churn, Map<String, BigDecimal> recommender) {
    }
}
