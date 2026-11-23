package com.dewlane.api;

/**
 * Settings every @SpringBootTest shares (the same settings = Spring builds the app once for all tests).
 *   AI_OFF                 the AI server address points at a port where nobody listens, so tests never
 *                          depend on (or change) a running Python server
 *   NO_SCHEDULED_SCORING   the hourly churn job stays asleep during tests
 */
final class TestSettings {

    static final String AI_OFF = "app.ml.base-url=http://127.0.0.1:9";
    static final String NO_SCHEDULED_SCORING = "app.ml.scoring-enabled=false";

    private TestSettings() {
    }
}
