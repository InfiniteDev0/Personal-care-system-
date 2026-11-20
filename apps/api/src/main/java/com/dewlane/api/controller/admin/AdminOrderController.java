package com.dewlane.api.controller.admin;

import com.dewlane.api.dto.admin.OrderStatusRequest;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.dto.order.OrderResponse;
import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.model.entity.OrderStatus;
import com.dewlane.api.service.admin.AdminOrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin · Orders")
@RestController
@RequestMapping("/api/admin/orders")
@RequiredArgsConstructor
public class AdminOrderController {

    private final AdminOrderService orders;

    @Operation(summary = "All orders, newest first (status, q = order number or name)")
    @GetMapping
    public PageResponse<OrderSummary> list(@RequestParam(required = false) OrderStatus status, @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size) {
        return orders.list(status, q, page, size);
    }

    @Operation(summary = "One order")
    @GetMapping("/{id}")
    public OrderResponse get(@PathVariable Long id) {
        return orders.get(id);
    }

    @Operation(summary = "Move an order along: PAID → PROCESSING → SHIPPED → DELIVERED; CANCELLED/REFUNDED return stock")
    @PatchMapping("/{id}/status")
    public OrderResponse status(@PathVariable Long id, @Valid @RequestBody OrderStatusRequest req) {
        return orders.updateStatus(id, req.status());
    }
}
