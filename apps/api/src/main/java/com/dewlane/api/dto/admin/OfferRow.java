package com.dewlane.api.dto.admin;

import java.time.Instant;

/** One discount code in the admin lists. status is EXPIRED once expiresAt has passed, even before the hourly clean-up. */
public record OfferRow(Long id, String code, Long userId, String customerName, String customerEmail, int percentOff,
        String status, String message, Instant sentAt, Instant expiresAt, Instant redeemedAt,
        boolean auto) {          // sent by auto win-back, not by an admin
}
