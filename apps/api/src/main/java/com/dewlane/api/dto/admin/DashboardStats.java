package com.dewlane.api.dto.admin;

import java.math.BigDecimal;
import java.util.List;

/**
 * Everything the admin dashboard shows. Trends compare the last 30 days with the 30 days before.
 */
public record DashboardStats(
        String currency,
        BigDecimal totalSales, long orderCount, BigDecimal averageOrder,
        long customers, long activeUsers, int activeDays, long newCustomers,
        long lowStockVariants,
        BigDecimal salesLast30, BigDecimal salesPrev30, long ordersLast30, long ordersPrev30, long activePrev30,
        List<TopCategory> topCategories, List<MonthlySales> salesByMonth,
        Churn churn) {

    /**
     * churnRate: of the customers who had bought before `windowDays` ago, the share with no order since
     * (what really happened). risk: the AI's latest forecast for the next 60 days.
     */
    public record Churn(Double churnRate, long lapsed, long base, int windowDays, ChurnSummary risk) {
    }

    public record TopCategory(String category, BigDecimal revenue, long units) {
    }

    public record MonthlySales(String month, BigDecimal sales, long orders) {
    }
}
