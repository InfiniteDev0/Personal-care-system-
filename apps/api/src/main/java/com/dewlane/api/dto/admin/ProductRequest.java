package com.dewlane.api.dto.admin;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;

/** Create or replace a product (admin). New products start as DRAFT (hidden) unless a status is given. */
public record ProductRequest(
        @NotBlank @Size(min = 2, max = 200) String name,
        @Size(max = 120) String tagline,
        @Size(max = 4000) String description,
        @NotBlank @Pattern(regexp = "skincare|haircare|body-bath|fragrance|mens-grooming") String category,
        @NotBlank @Pattern(regexp = "^[a-z0-9]+(-[a-z0-9]+)*$") String subCategory,
        @Min(0) @Max(90) Integer discountPercent,
        @Pattern(regexp = "DRAFT|LIVE|SOLD_OUT|DISCONTINUED") String status,
        Boolean isNew,
        Boolean isBestSeller,
        List<@Pattern(regexp = "dry|oily|combination|sensitive|normal") String> skinTypes,
        List<@Pattern(regexp = "straight|wavy|curly|coily") String> hairTypes,
        List<@Size(max = 40) String> concerns,
        List<@Size(max = 80) String> keyIngredients,
        List<@Pattern(regexp = "vegan|cruelty-free|fragrance-free|paraben-free|sulfate-free|dermatologist-tested") String> flags,
        @Size(max = 1000) String howToUse,
        List<@Size(max = 40) String> tags,
        Map<String, String> attributes,
        @NotEmpty @Size(max = 6) List<@Valid VariantRequest> variants) {
}
