package com.dewlane.api.dto.admin;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;

/** One size of a product. Leave sku empty for a new size: the API makes one (DW-SKN-1A2B3C-50ML). */
public record VariantRequest(
        @Pattern(regexp = "^DW-[A-Z0-9-]+$", message = "must look like DW-SKN-103-30ML") String sku,
        @NotNull @Min(1) @Max(5000) Integer size,
        @NotNull @Pattern(regexp = "ml|g") String unit,
        @NotNull @DecimalMin("1.00") BigDecimal price,
        @NotNull @Min(0) @Max(100000) Integer stock,
        Boolean isDefault) {
}
