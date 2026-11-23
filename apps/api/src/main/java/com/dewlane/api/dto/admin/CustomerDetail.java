package com.dewlane.api.dto.admin;

import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.dto.user.ProfileResponse;
import java.util.List;

/** One customer for the admin: profile, orders, latest churn score (null if never scored) and discount codes. */
public record CustomerDetail(ProfileResponse profile, List<OrderSummary> orders, CustomerChurn churn, List<OfferRow> offers) {
}
