package com.dewlane.api.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** "Send these customers X% off, valid for N days." */
public record SendOffersRequest(
        @NotEmpty(message = "Pick at least one customer") @Size(max = 500, message = "At most 500 customers at a time") List<Long> userIds,
        @NotNull @Min(value = 5, message = "The discount must be 5–50%") @Max(value = 50, message = "The discount must be 5–50%") Integer percentOff,
        @NotNull @Min(value = 1, message = "Valid for 1–60 days") @Max(value = 60, message = "Valid for 1–60 days") Integer validDays,
        @Size(max = 255) String message) {
}
