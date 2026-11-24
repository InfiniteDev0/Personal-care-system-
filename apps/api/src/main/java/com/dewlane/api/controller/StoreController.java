package com.dewlane.api.controller;

import com.dewlane.api.dto.catalog.ProductDetail;
import com.dewlane.api.dto.catalog.ProductFilter;
import com.dewlane.api.dto.catalog.ProductSummary;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.dto.review.ReviewRequest;
import com.dewlane.api.dto.review.ReviewResponse;
import com.dewlane.api.model.document.Category;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.CatalogService;
import com.dewlane.api.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Store", description = "Browse the catalogue (public) and review products")
@RestController
@RequestMapping("/api/store")
@RequiredArgsConstructor
public class StoreController {

    private final CatalogService catalog;
    private final ReviewService reviews;

    @Operation(summary = "Browse and search products",
            description = "Filters: category, subCategory, skinType, hairType, concern, flag, isNew, isBestSeller, minPrice, maxPrice, q. "
                    + "sort = newest | price_asc | price_desc | rating | popular | relevance. page from 0.")
    @GetMapping("/products")
    public PageResponse<ProductSummary> products(
            @RequestParam(required = false) String category, @RequestParam(required = false) String subCategory,
            @RequestParam(required = false) String skinType, @RequestParam(required = false) String hairType,
            @RequestParam(required = false) String concern, @RequestParam(required = false) String flag,
            @RequestParam(required = false) Boolean isNew, @RequestParam(required = false) Boolean isBestSeller,
            @RequestParam(required = false) BigDecimal minPrice, @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String q, @RequestParam(required = false) String sort,
            @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size) {
        return catalog.search(new ProductFilter(category, subCategory, skinType, hairType, concern, flag, isNew, isBestSeller,
                minPrice, maxPrice, q, sort, page, size));
    }

    @Operation(summary = "One product page: sizes with price and stock, ingredients, specs")
    @GetMapping("/products/{slug}")
    public ProductDetail product(@PathVariable String slug) {
        return ProductDetail.from(catalog.bySlug(slug));
    }

    @Operation(summary = "You may also like: the AI's similar items, topped up with same-type products if the AI is off")
    @GetMapping("/products/{id}/similar")
    public List<ProductSummary> similar(@PathVariable String id, @RequestParam(defaultValue = "6") int k) {
        return catalog.similar(id, k);
    }

    @Operation(summary = "Departments with their sub-categories, in menu order")
    @GetMapping("/categories")
    public List<Category> categories() {
        return catalog.categories();
    }

    @Operation(summary = "Reviews for a product, newest first (mine = true on the signed-in shopper's own review)")
    @GetMapping("/products/{id}/reviews")
    public List<ReviewResponse> reviews(@AuthenticationPrincipal AuthUser me, @PathVariable String id) {
        return reviews.forProduct(id, me == null ? null : me.id());
    }

    @Operation(summary = "Review a product 1-5 stars (one review per product)")
    @PostMapping("/products/{id}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse review(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @Valid @RequestBody ReviewRequest req) {
        return reviews.add(me.id(), id, req);
    }
}
