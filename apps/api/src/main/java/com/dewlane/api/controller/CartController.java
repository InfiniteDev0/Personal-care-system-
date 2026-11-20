package com.dewlane.api.controller;

import com.dewlane.api.dto.cart.AddToCartRequest;
import com.dewlane.api.dto.cart.CartResponse;
import com.dewlane.api.dto.cart.UpdateCartItemRequest;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.CartService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Bag", description = "The shopping bag, priced live (free delivery from KES 3,000)")
@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
public class CartController {

    private final CartService cart;

    @Operation(summary = "My bag")
    @GetMapping
    public CartResponse get(@AuthenticationPrincipal AuthUser me) {
        return cart.get(me.id());
    }

    @Operation(summary = "Add a product in one size { productId, sku, quantity }")
    @PostMapping("/items")
    public CartResponse add(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody AddToCartRequest req,
            @RequestHeader(value = "X-Session-Id", required = false) String sessionId,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return cart.add(me.id(), req, sessionId, userAgent);
    }

    @Operation(summary = "Change a line's quantity")
    @PatchMapping("/items/{itemId}")
    public CartResponse update(@AuthenticationPrincipal AuthUser me, @PathVariable Long itemId,
            @Valid @RequestBody UpdateCartItemRequest req) {
        return cart.updateQuantity(me.id(), itemId, req.quantity());
    }

    @Operation(summary = "Remove a line")
    @DeleteMapping("/items/{itemId}")
    public CartResponse remove(@AuthenticationPrincipal AuthUser me, @PathVariable Long itemId,
            @RequestHeader(value = "X-Session-Id", required = false) String sessionId,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return cart.remove(me.id(), itemId, sessionId, userAgent);
    }

    @Operation(summary = "Empty the bag")
    @DeleteMapping
    public CartResponse clear(@AuthenticationPrincipal AuthUser me) {
        return cart.clear(me.id());
    }
}
