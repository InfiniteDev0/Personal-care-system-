package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.CartItem;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {

    List<CartItem> findByUserIdOrderByCreatedAtAsc(Long userId);

    Optional<CartItem> findByUserIdAndSku(Long userId, String sku);

    Optional<CartItem> findByIdAndUserId(Long id, Long userId);

    @Transactional
    long deleteByUserId(Long userId);

    @Transactional
    long deleteByProductId(String productId);

    @Transactional
    long deleteByProductIdAndSku(String productId, String sku);
}
