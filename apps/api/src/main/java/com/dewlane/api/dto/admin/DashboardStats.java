package com.dewlane.api.dto.admin;

import java.math.BigDecimal;
import java.util.List;

/**
 * Everything the admin dashboard shows. Trends compare the last 30 days with the 30 days before.
 * Churn numbers join this card in Phase 7.
 */
public record DashboardStats(
        String currency,
        BigDecimal totalSales, long orderCount, BigDecimal averageOrder,
        long customers, long activeUsers, int activeDays, long newCustomers,
        long lowStockVariants,
        BigDecimal salesLast30, BigDecimal salesPrev30, long ordersLast30, long ordersPrev30, long activePrev30,
        List<TopCategory> topCategories, List<MonthlySales> salesByMonth) {

    public record TopCategory(String category, BigDecimal revenue, long units) {
    }

    public record MonthlySales(String month, BigDecimal sales, long orders) {
    }
}
