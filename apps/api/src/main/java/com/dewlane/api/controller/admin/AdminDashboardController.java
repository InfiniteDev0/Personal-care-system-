package com.dewlane.api.controller.admin;

import com.dewlane.api.dto.admin.DashboardStats;
import com.dewlane.api.service.admin.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin · Dashboard")
@RestController
@RequestMapping("/api/admin/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {

    private final DashboardService dashboard;

    @Operation(summary = "Total sales, orders, active users, top categories, sales by month, low stock")
    @GetMapping("/stats")
    public DashboardStats stats() {
        return dashboard.stats();
    }
}
