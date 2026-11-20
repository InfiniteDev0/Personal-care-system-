package com.dewlane.api.dto.admin;

import java.math.BigDecimal;

/** One size of one product and its stock (the inventory page lists these, lowest first). */
public record InventoryRow(String productId, String productName, String slug, String category, String status,
        String sku, String label, BigDecimal price, int stock, String level) {

    public static final int LOW_STOCK = 10;

    public static String levelFor(int stock) {
        return stock == 0 ? "OUT" : stock <= LOW_STOCK ? "LOW" : "OK";
    }
}
