package com.dewlane.api.dto.auth;

import com.dewlane.api.model.entity.Gender;
import com.dewlane.api.model.entity.HairType;
import com.dewlane.api.model.entity.SkinType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

/**
 * Sign-up form. Only name, email and password are required; the beauty profile
 * (skin type, hair type, concerns, favourite departments) helps us pick products from day one.
 */
public record RegisterRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(min = 8, max = 72, message = "must be 8 to 72 characters")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "must contain a letter and a number") String password,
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
