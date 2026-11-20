package com.dewlane.api.service;

import com.dewlane.api.dto.user.DeviceResponse;
import com.dewlane.api.dto.user.ProfileResponse;
import com.dewlane.api.dto.user.UpdateProfileRequest;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.entity.User;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.UserDeviceRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The customer profile: demographics, tenure, devices, beauty profile and order totals. */
@Service
@RequiredArgsConstructor
public class ProfileService {

    private final UserRepository users;
    private final UserDeviceRepository devices;
    private final OrderRepository orders;

    @Transactional(readOnly = true)
    public ProfileResponse get(Long userId) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        return build(u);
    }

    @Transactional
    public ProfileResponse update(Long userId, UpdateProfileRequest req) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        if (req.name() != null) u.setName(req.name().trim());
        if (req.phone() != null) u.setPhone(blankToNull(req.phone()));
        if (req.city() != null) u.setCity(blankToNull(req.city()));
        if (req.country() != null) u.setCountry(blankToNull(req.country()));
        if (req.gender() != null) u.setGender(req.gender());
        if (req.dateOfBirth() != null) u.setDateOfBirth(req.dateOfBirth());
        if (req.skinType() != null) u.setSkinType(req.skinType());
        if (req.hairType() != null) u.setHairType(req.hairType());
        if (req.concerns() != null) u.setConcerns(new ArrayList<>(req.concerns()));
        if (req.preferredCategories() != null) u.setPreferredCategories(new ArrayList<>(req.preferredCategories()));
        users.save(u);
        return build(u);
    }

    /** Also used by the admin customer page. */
    public ProfileResponse build(User u) {
        List<DeviceResponse> deviceList = devices.findByUserIdOrderByLastSeenDesc(u.getId()).stream().map(DeviceResponse::from).toList();
        List<Object[]> totals = orders.customerTotals(OrderRepository.SALE_STATUSES, List.of(u.getId()));
        long orderCount = 0;
        BigDecimal spent = Pricing.money(BigDecimal.ZERO);
        Instant lastOrder = null;
        if (!totals.isEmpty()) {
            Object[] t = totals.get(0);
            orderCount = ((Number) t[1]).longValue();
            spent = Pricing.money((BigDecimal) t[2]);
            lastOrder = (Instant) t[3];
        }
        Integer age = u.getDateOfBirth() == null ? null : Period.between(u.getDateOfBirth(), LocalDate.now(ZoneOffset.UTC)).getYears();
        long tenure = u.getCreatedAt() == null ? 0 : ChronoUnit.DAYS.between(u.getCreatedAt(), Instant.now());
        return new ProfileResponse(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.getPhone(), u.getCity(), u.getCountry(),
                u.getAvatarUrl(), u.getGender(), u.getDateOfBirth(), age, u.getSkinType(), u.getHairType(),
                u.getConcerns() == null ? List.of() : u.getConcerns(),
                u.getPreferredCategories() == null ? List.of() : u.getPreferredCategories(),
                u.getCreatedAt(), tenure, u.getLastLoginAt(), deviceList.size(), deviceList, orderCount, spent, lastOrder);
    }

    private static String blankToNull(String s) {
        return s.isBlank() ? null : s.trim();
    }
}
