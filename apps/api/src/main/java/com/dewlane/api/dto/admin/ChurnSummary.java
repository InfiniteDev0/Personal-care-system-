package com.dewlane.api.dto.admin;

import java.time.Instant;

/** The latest scoring run at a glance (scoredAt is null before the first run). */
public record ChurnSummary(Instant scoredAt, String modelVersion, long scored, long high, long medium, long low,
        boolean running) {
}
