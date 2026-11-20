package com.dewlane.api.dto.wishlist;

import com.dewlane.api.dto.catalog.ProductSummary;
import java.time.Instant;

public record WishlistItemResponse(ProductSummary product, Instant addedAt) {
}
