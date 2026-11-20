package com.dewlane.api.dto.user;

import com.dewlane.api.model.entity.Gender;
import com.dewlane.api.model.entity.HairType;
import com.dewlane.api.model.entity.SkinType;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

/** PATCH: only the fields that are sent (not null) are changed. Email and role can't be changed here. */
public record UpdateProfileRequest(
        @Size(min = 1, max = 120) String name,
        @Size(max = 30) String phone,
        @Size(max = 80) String city,
        @Size(max = 60) String country,
        Gender gender,
        @Past LocalDate dateOfBirth,
        SkinType skinType,
        HairType hairType,
        @Size(max = 10) List<@Size(max = 40) String> concerns,
        @Size(max = 5) List<@Pattern(regexp = "skincare|haircare|body-bath|fragrance|mens-grooming") String> preferredCategories) {
}
