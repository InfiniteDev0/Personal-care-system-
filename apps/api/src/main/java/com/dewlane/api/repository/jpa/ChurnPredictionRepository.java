package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.ChurnPrediction;
import com.dewlane.api.model.entity.RiskLevel;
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

/** The churn scores. Every query reads ONE run (one predictedAt), normally the latest. */
public interface ChurnPredictionRepository extends JpaRepository<ChurnPrediction, Long> {

    @Query("select max(p.predictedAt) from ChurnPrediction p")
    Optional<Instant> latestRun();

    /** The run just before this one (empty for the very first run). */
    @Query("select max(p.predictedAt) from ChurnPrediction p where p.predictedAt < :at")
    Optional<Instant> runBefore(@Param("at") Instant at);

    /** Who was at this level in one run. */
    @Query("select p.userId from ChurnPrediction p where p.predictedAt = :at and p.riskLevel = :level order by p.probability desc")
    List<Long> userIdsAt(@Param("at") Instant at, @Param("level") RiskLevel level);

    /** [riskLevel, count] in one run. */
    @Query("select p.riskLevel, count(p) from ChurnPrediction p where p.predictedAt = :at group by p.riskLevel")
    List<Object[]> countByLevel(@Param("at") Instant at);

    /** [prediction, user] for the admin churn list, riskiest first. */
    @Query(value = """
            select p, u from ChurnPrediction p join User u on u.id = p.userId
            where p.predictedAt = :at and (:level is null or p.riskLevel = :level)
              and (:q is null or lower(u.name) like lower(concat('%', :q, '%'))
                   or lower(u.email) like lower(concat('%', :q, '%'))
                   or lower(u.city) like lower(concat('%', :q, '%')))
            order by p.probability desc, p.userId
            """, countQuery = """
            select count(p) from ChurnPrediction p join User u on u.id = p.userId
            where p.predictedAt = :at and (:level is null or p.riskLevel = :level)
              and (:q is null or lower(u.name) like lower(concat('%', :q, '%'))
                   or lower(u.email) like lower(concat('%', :q, '%'))
                   or lower(u.city) like lower(concat('%', :q, '%')))
            """)
    Page<Object[]> search(@Param("at") Instant at, @Param("level") RiskLevel level, @Param("q") String q, Pageable pageable);

    List<ChurnPrediction> findByPredictedAtAndUserIdIn(Instant at, Collection<Long> userIds);

    Optional<ChurnPrediction> findFirstByUserIdOrderByPredictedAtDesc(Long userId);

    Optional<ChurnPrediction> findFirstByPredictedAt(Instant at);

    /** Old runs are removed (offers that pointed at them keep working: the link becomes NULL). */
    @Modifying
    @Transactional
    @Query("delete from ChurnPrediction p where p.predictedAt < :before")
    int deleteOlderThan(@Param("before") Instant before);
}
