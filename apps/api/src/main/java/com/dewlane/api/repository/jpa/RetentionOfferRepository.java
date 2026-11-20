package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.RetentionOffer;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RetentionOfferRepository extends JpaRepository<RetentionOffer, Long> {

    Optional<RetentionOffer> findByCode(String code);
}
