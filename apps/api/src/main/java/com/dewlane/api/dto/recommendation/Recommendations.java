package com.dewlane.api.dto.recommendation;

import com.dewlane.api.dto.catalog.ProductSummary;
import java.util.List;

/**
 * "Recommended For You".
 * personal = true: picked by the AI for this customer; false: best sellers (the AI is off or knows nothing yet).
 * coldStart = true: a new customer, so the picks lean on their skin/hair profile.
 */
public record Recommendations(boolean personal, boolean coldStart, String modelVersion, List<Item> items) {

    /** becauseName = the past product that pulled this one up the most ("Because you liked ..."). */
    public record Item(ProductSummary product, String becauseName) {
    }
}
