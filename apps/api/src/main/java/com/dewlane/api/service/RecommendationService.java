package com.dewlane.api.service;

import com.dewlane.api.dto.catalog.ProductSummary;
import com.dewlane.api.dto.recommendation.Recommendations;
import com.dewlane.api.ml.MlClient;
import com.dewlane.api.ml.MlDto;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.repository.mongo.ProductRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

/**
 * Turns the AI's product ids into product cards.
 *
 * The AI was trained a while ago, so the kitchen re-checks today's shelf: a product hidden or sold
 * out since then is dropped (we ask for a few spare picks to make up for it). When the AI doesn't
 * answer, everyone gets the best sellers instead, so the carousel is never empty.
 */
@Service
@RequiredArgsConstructor
public class RecommendationService {

    private static final int SPARE = 4;

    private final MlClient ml;
    private final ProductRepository products;
    private final MongoTemplate mongo;

    public Recommendations forCustomer(Long userId, int k) {
        int n = Math.max(1, Math.min(k, 20));
        MlDto.Recommendations ai = ml.recommendations(userId, n + SPARE).orElse(null);
        if (ai != null && ai.items() != null && !ai.items().isEmpty()) {
            Map<String, Product> shelf = load(ai.items().stream()
                    .flatMap(i -> Stream.of(i.productId(), i.becauseProductId())).filter(Objects::nonNull).toList());
            List<Recommendations.Item> items = new ArrayList<>();
            for (MlDto.RecommendedItem i : ai.items()) {
                Product p = shelf.get(i.productId());
                if (!buyable(p)) continue;
                Product because = i.becauseProductId() == null ? null : shelf.get(i.becauseProductId());
                items.add(new Recommendations.Item(ProductSummary.from(p), because == null ? null : because.getName()));
                if (items.size() == n) break;
            }
            if (!items.isEmpty()) return new Recommendations(true, ai.coldStart(), ai.modelVersion(), items);
        }
        return new Recommendations(false, false, null, bestSellers(n, Set.of()).stream()
                .map(p -> new Recommendations.Item(p, null)).toList());
    }

    /**
     * "You may also like" from the AI, in its order, buyable only, never the product itself.
     * Empty when the AI has no answer (the caller then uses the same-department rule).
     */
    public List<ProductSummary> similar(String productId, int k) {
        MlDto.Similar ai = ml.similar(productId, k + SPARE).orElse(null);
        if (ai == null || ai.items() == null) return List.of();
        Map<String, Product> shelf = load(ai.items().stream().map(MlDto.SimilarItem::productId).toList());
        return ai.items().stream()
                .map(i -> shelf.get(i.productId()))
                .filter(p -> buyable(p) && !p.getId().equals(productId))
                .limit(k)
                .map(ProductSummary::from)
                .toList();
    }

    /** Best sellers first, then the best rated, LIVE and in stock. */
    public List<ProductSummary> bestSellers(int n, Set<String> skip) {
        Query q = Query.query(Criteria.where("status").is("LIVE"))
                .with(Sort.by(Sort.Order.desc("isBestSeller"), Sort.Order.desc("ratings.count"), Sort.Order.desc("ratings.average"),
                        Sort.Order.asc("_id")));
        Set<String> seen = new HashSet<>(skip);
        return mongo.find(q, Product.class).stream()
                .filter(p -> buyable(p) && seen.add(p.getId()))
                .limit(n)
                .map(ProductSummary::from)
                .toList();
    }

    private Map<String, Product> load(List<String> ids) {
        return products.findAllById(ids.stream().distinct().toList()).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
    }

    private static boolean buyable(Product p) {
        return p != null && "LIVE".equals(p.getStatus()) && p.totalStock() > 0;
    }
}
