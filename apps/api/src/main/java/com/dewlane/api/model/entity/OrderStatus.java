package com.dewlane.api.model.entity;

/** The life of an order: PAID → PROCESSING → SHIPPED → DELIVERED, or CANCELLED / REFUNDED. */
public enum OrderStatus {
    PENDING, PAID, PROCESSING, SHIPPED, DELIVERED, CANCELLED, REFUNDED
}
