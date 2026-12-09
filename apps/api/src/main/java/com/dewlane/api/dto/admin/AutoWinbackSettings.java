package com.dewlane.api.dto.admin;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;

/** The auto win-back form: on or off, and the code it sends. updatedAt is filled in on the way out. */
public record AutoWinbackSettings(
        @NotNull Boolean enabled,
        @NotNull @Min(value = 5, message = "The discount must be 5–50%") @Max(value = 50, message = "The discount must be 5–50%") Integer percentOff,
        @NotNull @Min(value = 1, message = "Valid for 1–60 days") @Max(value = 60, message = "Valid for 1–60 days") Integer validDays,
        Instant updatedAt) {
}
