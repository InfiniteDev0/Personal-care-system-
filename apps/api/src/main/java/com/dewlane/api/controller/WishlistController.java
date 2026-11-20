package com.dewlane.api.controller;

import com.dewlane.api.dto.wishlist.WishlistItemResponse;
import com.dewlane.api.dto.wishlist.WishlistRequest;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.WishlistService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Wishlist")
@RestController
@RequestMapping("/api/wishlist")
@RequiredArgsConstructor
public class WishlistController {

    private final WishlistService wishlist;

    @Operation(summary = "My saved products")
    @GetMapping
    public List<WishlistItemResponse> list(@AuthenticationPrincipal AuthUser me) {
        return wishlist.list(me.id());
    }

    @Operation(summary = "Save a product")
    @PostMapping
    public List<WishlistItemResponse> add(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody WishlistRequest req,
            @RequestHeader(value = "X-Session-Id", required = false) String sessionId,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return wishlist.add(me.id(), req.productId(), sessionId, userAgent);
    }

    @Operation(summary = "Remove a saved product")
    @DeleteMapping("/{productId}")
    public List<WishlistItemResponse> remove(@AuthenticationPrincipal AuthUser me, @PathVariable String productId) {
        return wishlist.remove(me.id(), productId);
    }
}
