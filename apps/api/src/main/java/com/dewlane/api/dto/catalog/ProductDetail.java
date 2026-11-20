package com.dewlane.api.dto.catalog;

import com.dewlane.api.model.document.Product;
import com.dewlane.api.service.Pricing;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/** The full product page: every size with its live price and stock, plus specs and ingredients. */
public record ProductDetail(
        String id, String slug, String name, String tagline, String description, String category, String subCategory,
        BigDecimal basePrice, Integer discountPercent, String status, Boolean isNew, Boolean isBestSeller,
        List<String> skinTypes, List<String> hairTypes, List<String> concerns, List<String> keyIngredients,
        List<String> flags, String howToUse, List<String> tags, List<String> images, Map<String, String> attributes,
        List<VariantView> variants, Double rating, Integer reviewCount, int totalStock, Instant createdAt, Instant updatedAt) {

    public record VariantView(String sku, String label, Integer size, String unit, BigDecimal price, BigDecimal finalPrice,
            Integer stock, boolean inStock, Boolean isDefault) {
    }

    public static ProductDetail from(Product p) {
        List<VariantView> variants = p.getVariants().stream()
                .map(v -> new VariantView(v.getSku(), v.getLabel(), v.getSize(), v.getUnit(), v.getPrice(),
                        Pricing.unitPrice(p, v), v.getStock(), v.getStock() != null && v.getStock() > 0, v.getIsDefault()))
                .toList();
        return new ProductDetail(p.getId(), p.getSlug(), p.getName(), p.getTagline(), p.getDescription(), p.getCategory(),
                p.getSubCategory(), p.getBasePrice(), p.getDiscountPercent(), p.getStatus(), p.getIsNew(), p.getIsBestSeller(),
                p.getSkinTypes(), p.getHairTypes(), p.getConcerns(), p.getKeyIngredients(), p.getFlags(), p.getHowToUse(),
                p.getTags(), p.getImages(), p.getAttributes(), variants, p.getRatings().getAverage(), p.getRatings().getCount(),
                p.totalStock(), p.getCreatedAt(), p.getUpdatedAt());
    }
}
