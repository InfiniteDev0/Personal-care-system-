package com.dewlane.api.service;

import com.dewlane.api.dto.catalog.ProductFilter;
import com.dewlane.api.dto.catalog.ProductSummary;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.document.Category;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.repository.mongo.CategoryRepository;
import com.dewlane.api.repository.mongo.ProductRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.bson.types.Decimal128;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.TextCriteria;
import org.springframework.data.mongodb.core.query.TextQuery;
import org.springframework.stereotype.Service;

/**
 * The chef for the catalogue (MongoDB). Browsing builds ONE query from the filters;
 * MongoDB's indexes (category+price, skin types, concerns, the text index) keep it fast.
 */
@Service
@RequiredArgsConstructor
public class CatalogService {

    /** What shoppers can see. DRAFT and DISCONTINUED stay hidden. */
    public static final List<String> VISIBLE = List.of("LIVE", "SOLD_OUT");

    private final MongoTemplate mongo;
    private final ProductRepository products;
    private final CategoryRepository categories;
    private final RecommendationService recommendations;

    public PageResponse<ProductSummary> search(ProductFilter f) {
        List<Criteria> rules = new ArrayList<>();
        rules.add(Criteria.where("status").in(VISIBLE));
        if (notBlank(f.category())) rules.add(Criteria.where("category").is(lower(f.category())));
        if (notBlank(f.subCategory())) rules.add(Criteria.where("subCategory").is(lower(f.subCategory())));
        if (notBlank(f.skinType())) rules.add(Criteria.where("skinTypes").is(lower(f.skinType())));
        if (notBlank(f.hairType())) rules.add(Criteria.where("hairTypes").is(lower(f.hairType())));
        if (notBlank(f.concern())) rules.add(Criteria.where("concerns").is(lower(f.concern())));
        if (notBlank(f.flag())) rules.add(Criteria.where("flags").is(lower(f.flag())));
        if (Boolean.TRUE.equals(f.isNew())) rules.add(Criteria.where("isNew").is(true));
        if (Boolean.TRUE.equals(f.isBestSeller())) rules.add(Criteria.where("isBestSeller").is(true));
        if (f.minPrice() != null || f.maxPrice() != null) {
            Criteria price = Criteria.where("basePrice");
            if (f.minPrice() != null) price = price.gte(new Decimal128(f.minPrice()));
            if (f.maxPrice() != null) price = price.lte(new Decimal128(f.maxPrice()));
            rules.add(price);
        }
        Criteria all = new Criteria().andOperator(rules);

        boolean hasText = notBlank(f.q());
        int page = f.pageOrDefault();
        int size = f.sizeOrDefault();

        Query query = hasText ? TextQuery.queryText(TextCriteria.forDefaultLanguage().matching(f.q().trim())) : new Query();
        query.addCriteria(all);
        Query countQuery = Query.of(query);

        String sort = f.sort() == null || f.sort().isBlank() ? (hasText ? "relevance" : "newest") : f.sort();
        if (hasText && sort.equals("relevance")) {
            ((TextQuery) query).sortByScore();
        } else {
            query.with(sortFor(sort));
        }
        query.with(PageRequest.of(page, size));

        List<ProductSummary> items = mongo.find(query, Product.class).stream().map(ProductSummary::from).toList();
        long total = mongo.count(countQuery, Product.class);
        return PageResponse.of(items, page, size, total);
    }

    private static Sort sortFor(String sort) {
        return switch (sort) {
            case "price_asc" -> Sort.by(Sort.Order.asc("basePrice"), Sort.Order.asc("_id"));
            case "price_desc" -> Sort.by(Sort.Order.desc("basePrice"), Sort.Order.asc("_id"));
            case "rating" -> Sort.by(Sort.Order.desc("ratings.average"), Sort.Order.desc("ratings.count"), Sort.Order.asc("_id"));
            case "popular" -> Sort.by(Sort.Order.desc("isBestSeller"), Sort.Order.desc("ratings.count"), Sort.Order.asc("_id"));
            case "newest", "relevance" -> Sort.by(Sort.Order.desc("createdAt"), Sort.Order.asc("_id"));
            default -> throw ApiException.badRequest("sort must be one of: newest, price_asc, price_desc, rating, popular, relevance");
        };
    }

    /** The product page. */
    public Product bySlug(String slug) {
        return products.findBySlug(slug)
                .filter(p -> VISIBLE.contains(p.getStatus()))
                .orElseThrow(() -> ApiException.notFound("No product called '" + slug + "'"));
    }

    /** Any shopper-visible product by id (wishlist, reviews). */
    public Product requireVisible(String productId) {
        return products.findById(Ids.productId(productId))
                .filter(p -> VISIBLE.contains(p.getStatus()))
                .orElseThrow(() -> ApiException.notFound("Product not found"));
    }

    /** A product that can go in the bag right now (LIVE: not sold out, draft or discontinued). */
    public Product requireBuyable(String productId) {
        Product p = products.findById(Ids.productId(productId)).orElseThrow(() -> ApiException.notFound("Product not found"));
        if (!"LIVE".equals(p.getStatus())) {
            throw ApiException.conflict(p.getName() + " is not available to buy right now");
        }
        return p;
    }

    /**
     * "You may also like": the AI's picks first (bought or viewed together + alike in type, skin/hair
     * types, concerns, ingredients and price). If the AI is off, or has fewer than asked, the gaps are
     * filled by the simple rule: same sub-category first, then the same department, best sellers first.
     */
    public List<ProductSummary> similar(String productId, int limit) {
        Product p = requireVisible(productId);
        int n = Math.max(1, Math.min(limit, 12));
        List<ProductSummary> out = new ArrayList<>(recommendations.similar(p.getId(), n));
        if (out.size() >= n) return out;

        Set<String> have = new HashSet<>(out.stream().map(ProductSummary::id).toList());
        Query q = Query.query(Criteria.where("status").is("LIVE").and("_id").ne(p.getId()).and("category").is(p.getCategory()))
                .with(Sort.by(Sort.Order.desc("isBestSeller"), Sort.Order.desc("ratings.average"), Sort.Order.asc("_id")));
        mongo.find(q, Product.class).stream()
                .sorted((a, b) -> Boolean.compare(b.getSubCategory().equals(p.getSubCategory()), a.getSubCategory().equals(p.getSubCategory())))
                .filter(x -> !have.contains(x.getId()))
                .limit(n - out.size())
                .map(ProductSummary::from)
                .forEach(out::add);
        return out;
    }

    public List<Category> categories() {
        return categories.findAllByOrderByDisplayOrderAsc();
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static String lower(String s) {
        return s.trim().toLowerCase(Locale.ROOT);
    }
}
