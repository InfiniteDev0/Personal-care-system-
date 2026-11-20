package com.dewlane.api.repository.jpa;

import com.dewlane.api.model.entity.OrderItem;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    /** [category, revenue, units] for sales orders, best first (the dashboard's top categories). */
    @Query("""
            select i.category, coalesce(sum(i.unitPrice * i.quantity), 0), coalesce(sum(i.quantity), 0)
            from OrderItem i join i.order o
            where o.status in (com.dewlane.api.model.entity.OrderStatus.PAID,
                               com.dewlane.api.model.entity.OrderStatus.PROCESSING,
                               com.dewlane.api.model.entity.OrderStatus.SHIPPED,
                               com.dewlane.api.model.entity.OrderStatus.DELIVERED)
            group by i.category
            order by sum(i.unitPrice * i.quantity) desc
            """)
    List<Object[]> topCategories(Pageable pageable);
}
