package com.dewlane.api.service.admin;

import com.dewlane.api.dto.admin.CustomerDetail;
import com.dewlane.api.dto.admin.CustomerRow;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.entity.Role;
import com.dewlane.api.model.entity.User;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.UserDeviceRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.service.Pricing;
import com.dewlane.api.service.ProfileService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Customers for the admin: who they are and how much they buy. */
@Service
@RequiredArgsConstructor
public class AdminCustomerService {

    private final UserRepository users;
    private final OrderRepository orders;
    private final UserDeviceRepository devices;
    private final ProfileService profiles;
    private final ChurnService churn;
    private final RetentionService retention;

    @Transactional(readOnly = true)
    public PageResponse<CustomerRow> list(String q, Integer page, Integer size) {
        int p = page == null || page < 0 ? 0 : page;
        int s = size == null || size < 1 ? 20 : Math.min(size, 100);
        var result = users.search(Role.CUSTOMER, q == null || q.isBlank() ? null : q.trim(),
                PageRequest.of(p, s, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        List<Long> ids = result.getContent().stream().map(User::getId).toList();
        Map<Long, Object[]> totals = new HashMap<>();
        if (!ids.isEmpty()) {
            orders.customerTotals(OrderRepository.SALE_STATUSES, ids).forEach(t -> totals.put((Long) t[0], t));
        }
        var risk = churn.latestFor(ids);
        return PageResponse.of(result.map(u -> {
            Object[] t = totals.get(u.getId());
            var r = risk.get(u.getId());
            return new CustomerRow(u.getId(), u.getName(), u.getEmail(), u.getCity(),
                    u.getSkinType() == null ? null : u.getSkinType().name(), u.getHairType() == null ? null : u.getHairType().name(),
                    u.getCreatedAt(), u.getLastLoginAt(),
                    t == null ? 0 : ((Number) t[1]).longValue(),
                    t == null ? Pricing.money(BigDecimal.ZERO) : Pricing.money((BigDecimal) t[2]),
                    t == null ? null : (Instant) t[3],
                    devices.countByUserId(u.getId()),
                    r == null ? null : r.getRiskLevel().name(), r == null ? null : r.getProbability().doubleValue());
        }));
    }

    @Transactional(readOnly = true)
    public CustomerDetail get(Long id) {
        User u = users.findById(id).filter(x -> x.getRole() == Role.CUSTOMER)
                .orElseThrow(() -> ApiException.notFound("Customer not found"));
        List<OrderSummary> list = orders.findByUserIdOrderByCreatedAtDesc(id).stream().map(OrderSummary::from).toList();
        return new CustomerDetail(profiles.build(u), list, churn.forCustomer(id).orElse(null), retention.forCustomer(id));
    }
}
