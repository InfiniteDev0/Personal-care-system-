package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.AutoWinback;
import org.springframework.data.jpa.repository.JpaRepository;

/** The single auto win-back settings row. */
public interface AutoWinbackRepository extends JpaRepository<AutoWinback, Integer> {
}
