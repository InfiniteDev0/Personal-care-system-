package com.dewlane.api.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** The auto win-back switch and its offer (one row, id 1). See RetentionService.autoWinback. */
@Entity
@Table(name = "auto_winback")
@Getter
@Setter
@NoArgsConstructor
public class AutoWinback {

    @Id
    @JdbcTypeCode(SqlTypes.TINYINT)
    private Integer id = 1;

    @Column(nullable = false)
    private boolean enabled;

    @JdbcTypeCode(SqlTypes.TINYINT)
    @Column(nullable = false)
    private Integer percentOff = 15;

    @JdbcTypeCode(SqlTypes.TINYINT)
    @Column(nullable = false)
    private Integer validDays = 14;

    private Long updatedBy;

    @Column(nullable = false, insertable = false, updatable = false)
    private Instant updatedAt;
}
