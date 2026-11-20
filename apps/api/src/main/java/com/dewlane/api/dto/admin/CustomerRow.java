package com.dewlane.api.dto.admin;

import java.math.BigDecimal;
import java.time.Instant;

/** A customer in the admin list, with their order totals. Churn risk joins this row in Phase 7. */
public record CustomerRow(Long id, String name, String email, String city, String skinType, String hairType,
        Instant memberSince, Instant lastLoginAt, long orders, BigDecimal totalSpent, Instant lastOrderAt, long devices) {
}
