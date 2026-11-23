package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.OfferStatus;
import com.dewlane.api.model.entity.RetentionOffer;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface RetentionOfferRepository extends JpaRepository<RetentionOffer, Long> {

    Optional<RetentionOffer> findByCode(String code);

    boolean existsByCode(String code);

    List<RetentionOffer> findByUserIdInAndStatus(Collection<Long> userIds, OfferStatus status);

    List<RetentionOffer> findByUserIdOrderBySentAtDesc(Long userId);

    List<RetentionOffer> findByUserIdAndStatusOrderBySentAtDesc(Long userId, OfferStatus status);

    Optional<RetentionOffer> findByIdAndUserId(Long id, Long userId);

    Page<RetentionOffer> findByStatus(OfferStatus status, Pageable pageable);

    /** [status, count] over all offers (Model Health: did the offers work?). */
    @Query("select o.status, count(o) from RetentionOffer o group by o.status")
    List<Object[]> countByStatus();

    /** Codes past their end date stop being SENT (run hourly). */
    @Modifying
    @Transactional
    @Query("update RetentionOffer o set o.status = :expired where o.status = :sent and o.expiresAt < :now")
    int expire(@Param("sent") OfferStatus sent, @Param("expired") OfferStatus expired, @Param("now") Instant now);
}
