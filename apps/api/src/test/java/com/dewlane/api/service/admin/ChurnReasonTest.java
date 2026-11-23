package com.dewlane.api.service.admin;

import static org.assertj.core.api.Assertions.assertThat;

import com.dewlane.api.ml.MlDto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** The AI's reasons become short sentences an admin can read at a glance (no Spring, no database). */
class ChurnReasonTest {

    @Test
    @DisplayName("Reasons read naturally: whole days, percentages, shillings")
    void reasonsReadNaturally() {
        assertThat(ChurnService.sentence(new MlDto.Reason("days_since_last_visit", "Days since last visit", 93.4, 11.6, 0.2)))
                .isEqualTo("Days since last visit: 93 (typical 12)");
        assertThat(ChurnService.sentence(new MlDto.Reason("cart_abandon_rate", "Share of bags left without buying", 0.667, 0.25, 0.1)))
                .isEqualTo("Share of bags left without buying: 67% (typical 25%)");
        assertThat(ChurnService.sentence(new MlDto.Reason("avg_order_value", "Average order value", 3250.4, 2900, 0.05)))
                .isEqualTo("Average order value: KES 3,250 (typical KES 2,900)");
        assertThat(ChurnService.number("refill_overdue", 3.24)).isEqualTo("3.2");
        assertThat(ChurnService.number("visits_last_30", 2.0)).isEqualTo("2");
    }

    @Test
    @DisplayName("Risk filter accepts HIGH/MEDIUM/LOW/ALL in any case")
    void riskFilter() {
        assertThat(ChurnService.parseLevel("high")).hasToString("HIGH");
        assertThat(ChurnService.parseLevel("ALL")).isNull();
        assertThat(ChurnService.parseLevel(null)).isNull();
    }
}
