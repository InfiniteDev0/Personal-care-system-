package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.Order;
import com.dewlane.api.model.entity.OrderStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Reads the receipts. "Sales" = orders that were paid for and not cancelled or refunded.
 * @EntityGraph loads the order lines in the same trip, so we don't ask MySQL once per line.
 */
public interface OrderRepository extends JpaRepository<Order, Long> {

    List<OrderStatus> SALE_STATUSES = List.of(OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED);

    @EntityGraph(attributePaths = "items")
    List<Order> findByUserIdOrderByCreatedAtDesc(Long userId);

    @EntityGraph(attributePaths = "items")
    Optional<Order> findByIdAndUserId(Long id, Long userId);

    @EntityGraph(attributePaths = "items")
    Optional<Order> findWithItemsById(Long id);

    @Query("""
            select o from Order o
            where (:status is null or o.status = :status)
              and (:q is null or lower(o.orderNumber) like lower(concat('%', :q, '%'))
                   or lower(o.shippingName) like lower(concat('%', :q, '%')))
            """)
    Page<Order> search(@Param("status") OrderStatus status, @Param("q") String q, Pageable pageable);

    @Query("select coalesce(sum(o.total), 0) from Order o where o.status in :statuses")
    BigDecimal totalSales(@Param("statuses") List<OrderStatus> statuses);

    long countByStatusIn(List<OrderStatus> statuses);

    /** [sales, count] between two moments (for the trend badges). */
    @Query("""
            select coalesce(sum(o.total), 0), count(o) from Order o
            where o.status in :statuses and o.createdAt >= :from and o.createdAt < :to
            """)
    List<Object[]> salesBetween(@Param("statuses") List<OrderStatus> statuses, @Param("from") Instant from, @Param("to") Instant to);

    /** [yyyy-MM, sales, orders] per month since a date (the sales chart). */
    @Query(value = """
            select date_format(created_at, '%Y-%m') as month, sum(total) as sales, count(*) as orders
            from orders
            where status in ('PAID','PROCESSING','SHIPPED','DELIVERED') and created_at >= :since
            group by month order by month
            """, nativeQuery = true)
    List<Object[]> salesByMonth(@Param("since") Instant since);

    /** Per customer: [userId, orders, spent, lastOrderAt] for sales orders. */
    @Query("""
            select o.userId, count(o), coalesce(sum(o.total), 0), max(o.createdAt) from Order o
            where o.status in :statuses and o.userId in :userIds
            group by o.userId
            """)
    List<Object[]> customerTotals(@Param("statuses") List<OrderStatus> statuses, @Param("userIds") List<Long> userIds);

    boolean existsByUserIdAndStatusInAndItems_ProductId(Long userId, List<OrderStatus> statuses, String productId);
}
