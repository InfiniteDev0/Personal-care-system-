package com.dewlane.api.dto.user;

import java.time.Instant;

/** A discount code waiting for the logged-in customer (shown in the shop and at checkout). */
public record MyOffer(Long id, String code, int percentOff, String message, Instant expiresAt, boolean seen) {
}
