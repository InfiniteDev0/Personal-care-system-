package com.dewlane.api.dto.catalog;

import java.math.BigDecimal;

/**
 * Everything a shopper can filter by. All optional.
 * skinType / hairType / concern / flag match the product's lists (e.g. skinType=oily, flag=vegan).
 */
public record ProductFilter(
        String category, String subCategory, String skinType, String hairType, String concern, String flag,
        Boolean isNew, Boolean isBestSeller, BigDecimal minPrice, BigDecimal maxPrice,
        String q, String sort, Integer page, Integer size) {

    public int pageOrDefault() {
        return page == null || page < 0 ? 0 : page;
    }

    public int sizeOrDefault() {
        return size == null || size < 1 ? 12 : Math.min(size, 60);
    }
}
