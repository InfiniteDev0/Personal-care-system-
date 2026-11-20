package com.dewlane.api.service;

import com.dewlane.api.dto.catalog.ProductSummary;
import com.dewlane.api.dto.wishlist.WishlistItemResponse;
import com.dewlane.api.model.document.EventType;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.model.entity.WishlistItem;
import com.dewlane.api.repository.jpa.WishlistItemRepository;
import com.dewlane.api.repository.mongo.ProductRepository;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Saved products: the row lives in MySQL, the product details come from MongoDB. */
@Service
@RequiredArgsConstructor
public class WishlistService {

    private final WishlistItemRepository wishlist;
    private final ProductRepository products;
    private final CatalogService catalog;
    private final ClickstreamService clickstream;

    public List<WishlistItemResponse> list(Long userId) {
        List<WishlistItem> rows = wishlist.findByUserIdOrderByCreatedAtDesc(userId);
        Map<String, Product> byId = StreamSupport
                .stream(products.findAllById(rows.stream().map(WishlistItem::getProductId).toList()).spliterator(), false)
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        return rows.stream()
                .filter(r -> byId.containsKey(r.getProductId()) && CatalogService.VISIBLE.contains(byId.get(r.getProductId()).getStatus()))
                .map(r -> new WishlistItemResponse(ProductSummary.from(byId.get(r.getProductId())), r.getCreatedAt()))
                .toList();
    }

    public List<WishlistItemResponse> add(Long userId, String productId, String sessionId, String userAgent) {
        Product p = catalog.requireVisible(productId);
        if (!wishlist.existsByUserIdAndProductId(userId, p.getId())) {
            WishlistItem w = new WishlistItem();
            w.setUserId(userId);
            w.setProductId(p.getId());
            wishlist.save(w);
            clickstream.logServerEvent(userId, EventType.WISHLIST, p.getId(), p.getCategory(), null, sessionId, userAgent);
        }
        return list(userId);
    }

    public List<WishlistItemResponse> remove(Long userId, String productId) {
        wishlist.deleteByUserIdAndProductId(userId, Ids.productId(productId));
        return list(userId);
    }
}
