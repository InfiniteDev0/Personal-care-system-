package com.dewlane.api.service;

import com.dewlane.api.dto.order.OrderResponse;
import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.entity.Order;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.PaymentRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A customer's own order history. Someone else's order id gives 404, never their receipt. */
@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orders;
    private final PaymentRepository payments;

    @Transactional(readOnly = true)
    public List<OrderSummary> mine(Long userId) {
        return orders.findByUserIdOrderByCreatedAtDesc(userId).stream().map(OrderSummary::from).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse mine(Long userId, Long orderId) {
        Order o = orders.findByIdAndUserId(orderId, userId).orElseThrow(() -> ApiException.notFound("Order not found"));
        return OrderResponse.from(o, payments.findFirstByOrderIdOrderByIdDesc(o.getId()).orElse(null));
    }
}
