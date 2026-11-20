package com.dewlane.api.dto.catalog;

import com.dewlane.api.model.document.Product;
import com.dewlane.api.service.Pricing;
import java.math.BigDecimal;
import java.util.List;

/** A product card: enough for grids and carousels, without the full page details. */
public record ProductSummary(
        String id, String slug, String name, String tagline, String category, String subCategory,
        BigDecimal price, BigDecimal finalPrice, Integer discountPercent, int sizeCount, String defaultSku, String defaultLabel,
        Boolean isNew, Boolean isBestSeller, String image, Double rating, Integer reviewCount,
        boolean inStock, String status, List<String> skinTypes, List<String> concerns, List<String> flags) {

    public static ProductSummary from(Product p) {
        Product.Variant v = p.defaultVariant();
        BigDecimal from = p.getBasePrice();
        return new ProductSummary(p.getId(), p.getSlug(), p.getName(), p.getTagline(), p.getCategory(), p.getSubCategory(),
                from, Pricing.discounted(from, p.getDiscountPercent()), p.getDiscountPercent(), p.getVariants().size(),
                v == null ? null : v.getSku(), v == null ? null : v.getLabel(),
                p.getIsNew(), p.getIsBestSeller(), p.getImages().isEmpty() ? null : p.getImages().get(0),
                p.getRatings().getAverage(), p.getRatings().getCount(),
                "LIVE".equals(p.getStatus()) && p.totalStock() > 0, p.getStatus(),
                p.getSkinTypes(), p.getConcerns(), p.getFlags());
    }
}
