package com.dewlane.api.service.admin;

import com.dewlane.api.dto.admin.DashboardStats;
import com.dewlane.api.dto.admin.InventoryRow;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.model.entity.Role;
import com.dewlane.api.repository.jpa.OrderItemRepository;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.service.Pricing;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The dashboard numbers: sales and orders (MySQL), customers (MySQL), visitors and low stock (MongoDB). */
@Service
@RequiredArgsConstructor
public class DashboardService {

    /** "Active" = visited the shop (any click) during the last 30 days. */
    public static final int ACTIVE_DAYS = 30;

    /** A customer has churned after this many days without an order (the same window the AI predicts). */
    public static final int CHURN_DAYS = 60;

    private final OrderRepository orders;
    private final OrderItemRepository orderItems;
    private final UserRepository users;
    private final MongoTemplate mongo;
    private final ChurnService churn;

    @Transactional(readOnly = true)
    public DashboardStats stats() {
        Instant now = Instant.now();
        Instant since30 = now.minus(ACTIVE_DAYS, ChronoUnit.DAYS);
        Instant since60 = now.minus(2L * ACTIVE_DAYS, ChronoUnit.DAYS);

        BigDecimal sales = Pricing.money(orders.totalSales(OrderRepository.SALE_STATUSES));
        long orderCount = orders.countByStatusIn(OrderRepository.SALE_STATUSES);
        BigDecimal average = orderCount == 0 ? Pricing.money(BigDecimal.ZERO)
                : sales.divide(BigDecimal.valueOf(orderCount), 2, RoundingMode.HALF_UP);

        List<DashboardStats.TopCategory> top = orderItems.topCategories(PageRequest.of(0, 5)).stream()
                .map(r -> new DashboardStats.TopCategory((String) r[0], Pricing.money(new BigDecimal(r[1].toString())),
                        ((Number) r[2]).longValue()))
                .toList();

        // The last 12 months, oldest first (the sales chart)
        Instant yearAgo = LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1).minusMonths(11).atStartOfDay().toInstant(ZoneOffset.UTC);
        List<DashboardStats.MonthlySales> months = orders.salesByMonth(yearAgo).stream()
                .map(r -> new DashboardStats.MonthlySales((String) r[0], Pricing.money(new BigDecimal(r[1].toString())),
                        ((Number) r[2]).longValue()))
                .toList();

        Object[] last = orders.salesBetween(OrderRepository.SALE_STATUSES, since30, now).get(0);
        Object[] prev = orders.salesBetween(OrderRepository.SALE_STATUSES, since60, since30).get(0);

        return new DashboardStats(Pricing.CURRENCY, sales, orderCount, average,
                users.countByRole(Role.CUSTOMER), visitors(since30, now), ACTIVE_DAYS,
                users.countByRoleAndCreatedAtAfter(Role.CUSTOMER, since30),
                lowStockVariants(),
                Pricing.money(new BigDecimal(last[0].toString())), Pricing.money(new BigDecimal(prev[0].toString())),
                ((Number) last[1]).longValue(), ((Number) prev[1]).longValue(),
                visitors(since60, since30), top, months, churn(now));
    }

    private DashboardStats.Churn churn(Instant now) {
        Object[] r = orders.lapsedSince(now.minus(CHURN_DAYS, ChronoUnit.DAYS)).get(0);
        long base = ((Number) r[0]).longValue(), lapsed = ((Number) r[1]).longValue();
        return new DashboardStats.Churn(base == 0 ? null : lapsed / (double) base, lapsed, base, CHURN_DAYS, churn.summary());
    }

    /** Different customers who visited the shop (any click) in [from, to). */
    private long visitors(Instant from, Instant to) {
        return mongo.findDistinct(Query.query(Criteria.where("userId").ne(null).and("timestamp").gte(from).lt(to)),
                "userId", "clickstream_events", Object.class).size();
    }

    /** How many sizes have 10 or fewer left (counted inside MongoDB). */
    private long lowStockVariants() {
        Aggregation agg = Aggregation.newAggregation(
                Aggregation.unwind("variants"),
                Aggregation.match(Criteria.where("variants.stock").lte(InventoryRow.LOW_STOCK)),
                Aggregation.count().as("n"));
        var result = mongo.aggregate(agg, Product.class, org.bson.Document.class).getUniqueMappedResult();
        return result == null ? 0 : result.get("n", Number.class).longValue();
    }
}
