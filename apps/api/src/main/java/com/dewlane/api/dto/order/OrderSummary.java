package com.dewlane.api.dto.order;

import com.dewlane.api.model.entity.Order;
import com.dewlane.api.model.entity.OrderStatus;
import java.math.BigDecimal;
import java.time.Instant;

/** A row in an order list. */
public record OrderSummary(Long id, String orderNumber, Long userId, String customerName, OrderStatus status,
        BigDecimal total, String currency, int itemCount, Instant createdAt) {

    public static OrderSummary from(Order o) {
        int count = o.getItems().stream().mapToInt(i -> i.getQuantity()).sum();
        return new OrderSummary(o.getId(), o.getOrderNumber(), o.getUserId(), o.getShippingName(), o.getStatus(),
                o.getTotal(), o.getCurrency(), count, o.getCreatedAt());
    }
}
