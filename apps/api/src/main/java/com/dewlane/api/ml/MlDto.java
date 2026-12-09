package com.dewlane.api.ml;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import java.util.Map;

/**
 * The shapes of the Python server's answers (ml/api/schemas.py). Python writes snake_case
 * ("user_id"), Java writes camelCase (userId): @JsonProperty translates.
 * Unknown fields are ignored, so Python can add fields without breaking the kitchen.
 */
public final class MlDto {

    private MlDto() {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Reason(String feature, String label, double value, double typical,
            @JsonProperty("risk_drop") double riskDrop) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Prediction(@JsonProperty("user_id") long userId,
            @JsonProperty("churn_probability") Double probability,
            @JsonProperty("risk_level") String riskLevel,
            List<Reason> reasons, String note) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChurnBatch(@JsonProperty("model_version") String modelVersion, String model,
            @JsonProperty("scored_as_of") String scoredAsOf, Map<String, Double> thresholds, int count,
            List<Prediction> predictions) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record RecommendedItem(@JsonProperty("product_id") String productId, double score,
            @JsonProperty("because_product_id") String becauseProductId) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Recommendations(@JsonProperty("user_id") long userId,
            @JsonProperty("model_version") String modelVersion, String source,
            @JsonProperty("cold_start") boolean coldStart, List<RecommendedItem> items) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record SimilarItem(@JsonProperty("product_id") String productId, double score) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Similar(@JsonProperty("product_id") String productId,
            @JsonProperty("model_version") String modelVersion, List<SimilarItem> items) {
    }

    /** POST /train and GET /train/status: idle, training, ready or failed. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record TrainingStatus(String state, @JsonAlias("started_at") String startedAt, Integer seconds, String error) {
    }
}
