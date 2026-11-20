package com.dewlane.api.dto.cart;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/** Add a product in one size (sku). Quantity defaults to 1. */
public record AddToCartRequest(
        @NotBlank @Pattern(regexp = "^[0-9a-f]{24}$", message = "must be a product id") String productId,
        @NotBlank @Pattern(regexp = "^DW-[A-Z0-9-]+$", message = "must be a Dewlane SKU") String sku,
        @Min(1) @Max(20) Integer quantity) {

    public int quantityOrOne() {
        return quantity == null ? 1 : quantity;
    }
}
