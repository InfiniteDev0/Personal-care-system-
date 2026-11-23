package com.dewlane.api.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * One customer's churn risk from one scoring run. All rows of a run share the same predictedAt,
 * so "the latest run" = the rows with the newest predictedAt.
 */
@Entity
@Table(name = "churn_predictions")
@Getter
@Setter
@NoArgsConstructor
public class ChurnPrediction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    /** 0.0000 to 1.0000: the chance of no paid order in the next 60 days. */
    @Column(nullable = false, precision = 5, scale = 4)
    private BigDecimal probability;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RiskLevel riskLevel;

    /** Readable reasons, e.g. ["Days since last visit: 154 (typical 12)"]. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<String> topFactors = new ArrayList<>();

    @Column(nullable = false, length = 40)
    private String modelVersion;

    @Column(nullable = false)
    private Instant predictedAt;
}
