package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.WishlistItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface WishlistItemRepository extends JpaRepository<WishlistItem, Long> {

    List<WishlistItem> findByUserIdOrderByCreatedAtDesc(Long userId);

    boolean existsByUserIdAndProductId(Long userId, String productId);

    @Transactional
    long deleteByUserIdAndProductId(Long userId, String productId);

    @Transactional
    long deleteByProductId(String productId);
}
