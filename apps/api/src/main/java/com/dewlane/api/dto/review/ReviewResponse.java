package com.dewlane.api.dto.review;

import com.dewlane.api.model.document.Review;
import java.time.Instant;

/** A review as shoppers see it (no user id). */
public record ReviewResponse(String id, String userName, String skinType, Integer rating, String title, String comment,
        Boolean verifiedPurchase, Instant createdAt) {

    public static ReviewResponse from(Review r) {
        return new ReviewResponse(r.getId(), r.getUserName(), r.getSkinType(), r.getRating(), r.getTitle(), r.getComment(),
                r.getVerifiedPurchase(), r.getCreatedAt());
    }
}
