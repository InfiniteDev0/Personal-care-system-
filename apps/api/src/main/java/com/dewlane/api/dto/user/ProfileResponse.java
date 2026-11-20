package com.dewlane.api.dto.user;

import com.dewlane.api.model.entity.Gender;
import com.dewlane.api.model.entity.HairType;
import com.dewlane.api.model.entity.Role;
import com.dewlane.api.model.entity.SkinType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * The full profile the spec asks for: demographics, tenure, devices registered, preferred
 * categories, plus the personal care profile and order totals.
 */
public record ProfileResponse(
        Long id, String name, String email, Role role, String phone, String city, String country, String avatarUrl,
        Gender gender, LocalDate dateOfBirth, Integer age,
        SkinType skinType, HairType hairType, List<String> concerns, List<String> preferredCategories,
        Instant memberSince, long tenureDays, Instant lastLoginAt,
        long devicesRegistered, List<DeviceResponse> devices,
        long orderCount, BigDecimal totalSpent, Instant lastOrderAt) {
}
