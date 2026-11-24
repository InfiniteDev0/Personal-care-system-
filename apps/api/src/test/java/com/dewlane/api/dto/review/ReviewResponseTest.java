package com.dewlane.api.dto.review;

import static org.assertj.core.api.Assertions.assertThat;

import com.dewlane.api.model.document.Review;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** "mine" lets the product page thank a shopper instead of offering the review form twice (no Spring, no database). */
class ReviewResponseTest {

    @Test
    @DisplayName("A review is 'mine' only for its author; guests and other shoppers see mine = false")
    void mineOnlyForTheAuthor() {
        Review r = new Review();
        r.setUserId(2L);
        r.setRating(5);

        assertThat(ReviewResponse.from(r, 2L).mine()).isTrue();
        assertThat(ReviewResponse.from(r, 3L).mine()).isFalse();
        assertThat(ReviewResponse.from(r, null).mine()).isFalse();
    }
}
