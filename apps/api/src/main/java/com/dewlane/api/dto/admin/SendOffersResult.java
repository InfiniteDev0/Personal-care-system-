package com.dewlane.api.dto.admin;

import java.util.List;

/** What happened: who got a code, and who was skipped and why. */
public record SendOffersResult(int sent, List<Sent> offers, List<Skipped> skipped) {

    public record Sent(Long userId, String name, String code) {
    }

    public record Skipped(Long userId, String reason) {
    }
}
