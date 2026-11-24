package com.dewlane.api.dto.review;

import com.dewlane.api.model.document.Review;
import java.time.Instant;

/**
 * A review as shoppers see it (no user id). mine = written by the person asking, so the product page can
 * thank them instead of offering the review form again.
 */
public record ReviewResponse(String id, String userName, String skinType, Integer rating, String title, String comment,
        Boolean verifiedPurchase, Instant createdAt, boolean mine) {

    public static ReviewResponse from(Review r, Long viewerId) {
        return new ReviewResponse(r.getId(), r.getUserName(), r.getSkinType(), r.getRating(), r.getTitle(), r.getComment(),
                r.getVerifiedPurchase(), r.getCreatedAt(), viewerId != null && viewerId.equals(r.getUserId()));
    }
}
