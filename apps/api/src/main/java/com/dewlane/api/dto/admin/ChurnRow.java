package com.dewlane.api.dto.admin;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** One customer on the admin churn page: the risk, why, and whether a discount is already waiting for them. */
public record ChurnRow(Long userId, String name, String email, String city,
        double probability, String riskLevel, List<String> reasons,
        long orders, BigDecimal totalSpent, Instant lastOrderAt,
        String activeOfferCode, Integer activeOfferPercent) {
}
