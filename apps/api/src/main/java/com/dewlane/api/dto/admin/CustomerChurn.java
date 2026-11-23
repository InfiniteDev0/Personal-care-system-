package com.dewlane.api.dto.admin;

import java.time.Instant;
import java.util.List;

/** One customer's latest churn score, for their admin page. */
public record CustomerChurn(double probability, String riskLevel, List<String> reasons, String modelVersion,
        Instant scoredAt) {
}
