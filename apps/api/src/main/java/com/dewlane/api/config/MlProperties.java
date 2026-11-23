package com.dewlane.api.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Reads app.ml.* from application.properties: where the Python AI server is and how long to wait for it. */
@ConfigurationProperties(prefix = "app.ml")
public record MlProperties(
        @DefaultValue("http://127.0.0.1:8002") String baseUrl,
        String apiKey,
        @DefaultValue("1s") Duration connectTimeout,
        @DefaultValue("2s") Duration readTimeout,
        @DefaultValue("90s") Duration batchTimeout,
        @DefaultValue("30s") Duration pauseAfterError,
        @DefaultValue("true") boolean scoringEnabled,
        @DefaultValue("6h") Duration scoringMaxAge) {

    /** False when .env has no real key: then we don't even try, and the shop uses its fallbacks. */
    public boolean configured() {
        return apiKey != null && !apiKey.isBlank() && !"change-me".equals(apiKey);
    }
}
