package com.dewlane.api.dto.admin;

import java.math.BigDecimal;

/** Did the retention offers work? redemptionRate = redeemed / (redeemed + expired + still waiting). */
public record OfferStats(long sent, long waiting, long redeemed, long expired, long cancelled, Double redemptionRate,
        long ordersWithOffer, BigDecimal revenueWithOffer) {
}
