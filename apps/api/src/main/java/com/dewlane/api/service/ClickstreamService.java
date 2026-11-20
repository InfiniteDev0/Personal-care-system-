package com.dewlane.api.service;

import com.dewlane.api.dto.event.EventRequest;
import com.dewlane.api.model.document.ClickstreamEvent;
import com.dewlane.api.model.document.EventType;
import com.dewlane.api.repository.mongo.ClickstreamRepository;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Writes the clickstream log (MongoDB). Views and searches come from the Next.js site
 * (POST /api/events); bag, wishlist and purchase events are logged here by the services.
 * A failed log never breaks the shopper's action: it is only noted in the server log.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ClickstreamService {

    private final ClickstreamRepository events;

    public void log(Long userId, EventRequest req, String userAgent) {
        ClickstreamEvent e = base(userId, req.type(), req.sessionId(), userAgent);
        e.setProductId(req.productId());
        e.setCategory(req.category());
        e.setQuery(req.query() == null ? null : req.query().trim());
        e.setPage(req.page() == null ? "/" : req.page());
        if (req.type() == EventType.RECOMMENDATION_VIEW || req.type() == EventType.RECOMMENDATION_CLICK) {
            e.setSource(req.source());
            e.setPersonal(req.personal());
            e.setPosition(req.position());
        }
        save(e);
    }

    /** An event the server itself notices (add to bag, wishlist, purchase). */
    public void logServerEvent(Long userId, EventType type, String productId, String category, Long orderId,
            String sessionId, String userAgent) {
        ClickstreamEvent e = base(userId, type, sessionId, userAgent);
        e.setProductId(productId);
        e.setCategory(category);
        e.setOrderId(orderId);
        e.setPage("/api");
        save(e);
    }

    private static ClickstreamEvent base(Long userId, EventType type, String sessionId, String userAgent) {
        ClickstreamEvent e = new ClickstreamEvent();
        e.setUserId(userId);
        e.setType(type);
        e.setSessionId(sessionId == null || sessionId.isBlank() ? "api-" + (userId == null ? "guest" : userId) : sessionId);
        e.setDevice(UserAgentParser.parse(userAgent).type().name());
        e.setTimestamp(Instant.now());
        return e;
    }

    private void save(ClickstreamEvent e) {
        try {
            events.save(e);
        } catch (RuntimeException ex) {
            log.warn("Could not log {} click: {}", e.getType(), ex.getMessage());
        }
    }
}
