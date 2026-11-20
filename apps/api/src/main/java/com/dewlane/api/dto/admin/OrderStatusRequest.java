package com.dewlane.api.dto.admin;

import com.dewlane.api.model.entity.OrderStatus;
import jakarta.validation.constraints.NotNull;

public record OrderStatusRequest(@NotNull OrderStatus status) {
}
