package com.dewlane.api.controller;

import com.dewlane.api.dto.order.CheckoutRequest;
import com.dewlane.api.dto.order.OrderResponse;
import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.CheckoutService;
import com.dewlane.api.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Orders", description = "Simulated checkout (M-Pesa, card or cash on delivery) and order history")
@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final CheckoutService checkout;
    private final OrderService orders;

    @Operation(summary = "Check out the bag: order + lines + payment, lowers stock, empties the bag")
    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse checkout(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody CheckoutRequest req,
            @RequestHeader(value = "X-Session-Id", required = false) String sessionId,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return checkout.checkout(me.id(), req, sessionId, userAgent);
    }

    @Operation(summary = "My orders, newest first")
    @GetMapping
    public List<OrderSummary> mine(@AuthenticationPrincipal AuthUser me) {
        return orders.mine(me.id());
    }

    @Operation(summary = "One of my orders")
    @GetMapping("/{id}")
    public OrderResponse one(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return orders.mine(me.id(), id);
    }
}
