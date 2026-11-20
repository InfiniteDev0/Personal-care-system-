package com.dewlane.api.dto.cart;

import java.math.BigDecimal;
import java.util.List;

/** The bag, priced live from the catalogue. available=false means the size sold out or was removed. */
public record CartResponse(List<Line> items, int itemCount, BigDecimal subtotal, BigDecimal shippingFee, BigDecimal total,
        BigDecimal freeShippingFrom, BigDecimal amountToFreeShipping, String currency) {

    public record Line(Long id, String productId, String slug, String name, String category, String image, String sku,
            String label, BigDecimal unitPrice, int quantity, BigDecimal lineTotal, int stock, boolean available) {
    }
}
