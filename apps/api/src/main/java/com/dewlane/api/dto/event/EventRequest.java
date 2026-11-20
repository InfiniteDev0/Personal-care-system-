package com.dewlane.api.dto.event;

import com.dewlane.api.model.document.EventType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** A click sent by the Next.js site. With a token, it is tied to the customer. */
public record EventRequest(
        @NotNull EventType type,
        @NotBlank @Size(max = 80) String sessionId,
        @Pattern(regexp = "^[0-9a-f]{24}$", message = "must be a product id") String productId,
        @Size(max = 40) String category,
        @Size(max = 200) String query,
        @Size(max = 300) String page,
        @Pattern(regexp = "home|product|cart") String source,
        Boolean personal,
        Integer position) {
}
