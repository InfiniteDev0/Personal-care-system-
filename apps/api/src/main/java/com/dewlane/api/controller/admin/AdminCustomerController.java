package com.dewlane.api.controller.admin;

import com.dewlane.api.dto.admin.CustomerDetail;
import com.dewlane.api.dto.admin.CustomerRow;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.service.admin.AdminCustomerService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin · Customers")
@RestController
@RequestMapping("/api/admin/customers")
@RequiredArgsConstructor
public class AdminCustomerController {

    private final AdminCustomerService customers;

    @Operation(summary = "Customers with order count, spend and devices (q = name, email or city)")
    @GetMapping
    public PageResponse<CustomerRow> list(@RequestParam(required = false) String q, @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        return customers.list(q, page, size);
    }

    @Operation(summary = "One customer's full profile and orders")
    @GetMapping("/{id}")
    public CustomerDetail get(@PathVariable Long id) {
        return customers.get(id);
    }
}
