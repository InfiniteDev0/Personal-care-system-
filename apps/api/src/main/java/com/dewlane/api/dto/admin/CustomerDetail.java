package com.dewlane.api.dto.admin;

import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.dto.user.ProfileResponse;
import java.util.List;

public record CustomerDetail(ProfileResponse profile, List<OrderSummary> orders) {
}
