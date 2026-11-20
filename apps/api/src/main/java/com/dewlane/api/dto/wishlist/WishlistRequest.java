package com.dewlane.api.dto.wishlist;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record WishlistRequest(@NotBlank @Pattern(regexp = "^[0-9a-f]{24}$", message = "must be a product id") String productId) {
}
