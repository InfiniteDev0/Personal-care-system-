package com.dewlane.api.model.document;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

/**
 * One page of the MongoDB "product album": a personal care product with its size variants inside it.
 * Matches database/mongodb/schemas/products.json (the validator rejects anything else).
 *
 * Each variant is a size (30 ml, 50 ml...) with its own price and stock.
 * basePrice is the lowest variant price, kept in sync so the shop can sort and filter by price.
 * skinTypes / hairTypes / concerns / keyIngredients / flags power the filters, search and recommender.
 *
 * Booleans are Boolean (not boolean) so their JSON names stay "isNew", "isBestSeller".
 */
@Document("products")
@Getter
@Setter
@NoArgsConstructor
public class Product {

    @Id
    private String id; // the ObjectId as 24 hex characters, e.g. 6760d1000000000000000103

    private String name;
    private String slug;
    private String tagline;
    private String description;
    private String category;
    private String subCategory;

    /** Stored as Decimal128 (exact money), never as a string or a double. */
    @Field(targetType = FieldType.DECIMAL128)
    private BigDecimal basePrice;

    private Integer discountPercent = 0;
    private String status = "LIVE";
    private Boolean isNew = false;
    private Boolean isBestSeller = false;

    private List<String> skinTypes = new ArrayList<>();
    private List<String> hairTypes = new ArrayList<>();
    private List<String> concerns = new ArrayList<>();
    private List<String> keyIngredients = new ArrayList<>();
    private List<String> flags = new ArrayList<>();
    private String howToUse;
    private List<String> tags = new ArrayList<>();
    private List<String> images = new ArrayList<>();
    private Map<String, String> attributes = new LinkedHashMap<>();
    private List<Variant> variants = new ArrayList<>();
    private Ratings ratings = new Ratings();

    private Instant createdAt;
    private Instant updatedAt;

    /** The variant with this SKU, or null. */
    public Variant variant(String sku) {
        return variants.stream().filter(v -> v.getSku().equals(sku)).findFirst().orElse(null);
    }

    /** The size shown first (the one marked default, else the first). */
    public Variant defaultVariant() {
        return variants.stream().filter(v -> Boolean.TRUE.equals(v.getIsDefault())).findFirst()
                .orElse(variants.isEmpty() ? null : variants.get(0));
    }

    public int totalStock() {
        return variants.stream().mapToInt(v -> v.getStock() == null ? 0 : v.getStock()).sum();
    }

    /** Keeps basePrice = the cheapest size (call after changing variants). */
    public void syncBasePrice() {
        variants.stream().map(Variant::getPrice).filter(p -> p != null).min(BigDecimal::compareTo)
                .ifPresent(this::setBasePrice);
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class Variant {
        private String sku;
        private String label; // "50 ml"
        private Integer size;
        private String unit; // ml | g

        @Field(targetType = FieldType.DECIMAL128)
        private BigDecimal price;

        private Integer stock = 0;
        private Boolean isDefault = false;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class Ratings {
        private Double average = 0.0;
        private Integer count = 0;
    }
}
