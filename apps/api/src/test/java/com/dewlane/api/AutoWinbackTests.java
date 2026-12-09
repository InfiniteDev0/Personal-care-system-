package com.dewlane.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.dewlane.api.dto.admin.AutoWinbackSettings;
import com.dewlane.api.model.entity.ChurnPrediction;
import com.dewlane.api.model.entity.RetentionOffer;
import com.dewlane.api.model.entity.RiskLevel;
import com.dewlane.api.repository.jpa.ChurnPredictionRepository;
import com.dewlane.api.repository.jpa.RetentionOfferRepository;
import com.dewlane.api.service.admin.RetentionService;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Auto win-back against the real database, with three made-up scoring runs dated tomorrow onwards
 * (so they are the newest runs): Wanjiru is LOW, then HIGH, then still HIGH.
 * Only the run where she BECOMES high should send her a code. Everything is removed afterwards.
 */
@SpringBootTest(properties = {TestSettings.AI_OFF, TestSettings.NO_SCHEDULED_SCORING})
class AutoWinbackTests {

    private static final long WANJIRU = 2L;

    @Autowired RetentionService retention;
    @Autowired ChurnPredictionRepository predictions;
    @Autowired RetentionOfferRepository offers;

    private final Instant day1 = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MILLIS);
    private final Instant day2 = day1.plus(1, ChronoUnit.DAYS);
    private final Instant day3 = day2.plus(1, ChronoUnit.DAYS);
    private AutoWinbackSettings before;

    @BeforeEach
    void threeRuns() {
        before = retention.autoWinback();
        predictions.saveAll(List.of(score(day1, RiskLevel.LOW, "0.20"), score(day2, RiskLevel.HIGH, "0.81"),
                score(day3, RiskLevel.HIGH, "0.84")));
    }

    @AfterEach
    void putEverythingBack() {
        offers.deleteAll(offers.findByUserIdOrderBySentAtDesc(WANJIRU).stream().filter(o -> o.getSentBy() == null).toList());
        predictions.deleteAll(predictions.findAll().stream().filter(p -> !p.getPredictedAt().isBefore(day1)).toList());
        retention.saveAutoWinback(null, before);
    }

    private static ChurnPrediction score(Instant at, RiskLevel level, String probability) {
        ChurnPrediction p = new ChurnPrediction();
        p.setUserId(WANJIRU);
        p.setProbability(new BigDecimal(probability));
        p.setRiskLevel(level);
        p.setTopFactors(List.of());
        p.setModelVersion("churn-test");
        p.setPredictedAt(at);
        return p;
    }

    private List<RetentionOffer> autoCodes() {
        return offers.findByUserIdOrderBySentAtDesc(WANJIRU).stream().filter(o -> o.getSentBy() == null).toList();
    }

    @Test
    @DisplayName("Off: no codes, whatever the runs say")
    void offSendsNothing() {
        retention.saveAutoWinback(null, new AutoWinbackSettings(false, 20, 10, null));
        assertThat(retention.autoWinback(day2)).isZero();
        assertThat(autoCodes()).isEmpty();
    }

    @Test
    @DisplayName("On: a code the run she becomes high risk, none while she stays high")
    void onlyWhenSheBecomesHighRisk() {
        retention.saveAutoWinback(null, new AutoWinbackSettings(true, 20, 10, null));

        assertThat(retention.autoWinback(day2)).isEqualTo(1);        // LOW -> HIGH
        assertThat(autoCodes()).singleElement().satisfies(o -> {
            assertThat(o.getPercentOff()).isEqualTo(20);
            assertThat(o.getCode()).startsWith("CARE-");
            assertThat(o.getMessage()).contains("20% off");
        });

        assertThat(retention.autoWinback(day3)).isZero();            // HIGH -> HIGH: no second code
        assertThat(autoCodes()).hasSize(1);
    }
}
