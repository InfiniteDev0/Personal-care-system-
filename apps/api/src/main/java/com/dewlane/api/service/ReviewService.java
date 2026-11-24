package com.dewlane.api.service;

import com.dewlane.api.dto.review.ReviewRequest;
import com.dewlane.api.dto.review.ReviewResponse;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.model.document.Review;
import com.dewlane.api.model.entity.User;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.repository.mongo.ReviewRepository;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** Star ratings. One review per customer per product; "verified purchase" is checked in MySQL. */
@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviews;
    private final CatalogService catalog;
    private final UserRepository users;
    private final OrderRepository orders;
    private final MongoTemplate mongo;

    /** viewerId = the signed-in shopper (null for a guest), used only to mark their own review. */
    public List<ReviewResponse> forProduct(String productId, Long viewerId) {
        Product p = catalog.requireVisible(productId);
        return reviews.findByProduct(new ObjectId(p.getId())).stream().map(r -> ReviewResponse.from(r, viewerId)).toList();
    }

    public ReviewResponse add(Long userId, String productId, ReviewRequest req) {
        Product p = catalog.requireVisible(productId);
        ObjectId pid = new ObjectId(p.getId());
        if (reviews.existsByProductAndUser(pid, userId)) {
            throw ApiException.conflict("You have already reviewed this product");
        }
        User u = users.findById(userId).orElseThrow(() -> ApiException.unauthorized("Please log in again"));
        Review r = new Review();
        r.setProductId(p.getId());
        r.setUserId(userId);
        r.setUserName(shortName(u.getName()));
        r.setSkinType(u.getSkinType() == null ? null : u.getSkinType().name().toLowerCase(Locale.ROOT));
        r.setRating(req.rating());
        r.setTitle(req.title() == null ? null : req.title().trim());
        r.setComment(req.comment() == null ? null : req.comment().trim());
        r.setVerifiedPurchase(orders.existsByUserIdAndStatusInAndItems_ProductId(userId, com.dewlane.api.repository.jpa.OrderRepository.SALE_STATUSES, p.getId()));
        r.setCreatedAt(Instant.now());
        Review saved = reviews.save(r);
        refreshRatings(pid);
        return ReviewResponse.from(saved, userId);
    }

    /** Keeps the product's ratings summary (average, count) in step with its reviews. */
    public void refreshRatings(ObjectId productId) {
        var agg = Aggregation.newAggregation(
                Aggregation.match(Criteria.where("productId").is(productId)),
                Aggregation.group().avg("rating").as("average").count().as("count"));
        Document res = mongo.aggregate(agg, "reviews", Document.class).getUniqueMappedResult();
        double average = res == null ? 0.0 : Math.round(res.get("average", Number.class).doubleValue() * 10) / 10.0;
        int count = res == null ? 0 : res.get("count", Number.class).intValue();
        mongo.updateFirst(Query.query(Criteria.where("_id").is(productId)),
                new Update().set("ratings", new Document("average", average).append("count", count)), Product.class);
    }

    /** "Wanjiru Kamau" → "Wanjiru K." */
    private static String shortName(String name) {
        String[] parts = name.trim().split("\\s+");
        return parts.length == 1 ? parts[0] : parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
    }
}
