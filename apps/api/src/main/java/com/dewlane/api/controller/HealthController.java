package com.dewlane.api.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The "we're open" sign, now also checking both storerooms. */
@Tag(name = "Health")
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class HealthController {

    private final JdbcTemplate jdbc;
    private final MongoTemplate mongo;

    @Operation(summary = "App, MySQL and MongoDB status")
    @GetMapping("/health")
    public Map<String, Object> health() {
        String mysql = check(() -> jdbc.queryForObject("SELECT 1", Integer.class));
        String mongodb = check(() -> mongo.getDb().runCommand(new Document("ping", 1)));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", "UP".equals(mysql) && "UP".equals(mongodb) ? "UP" : "DEGRADED");
        body.put("service", "dewlane-api");
        body.put("mysql", mysql);
        body.put("mongodb", mongodb);
        body.put("time", Instant.now().toString());
        return body;
    }

    private static String check(Runnable probe) {
        try {
            probe.run();
            return "UP";
        } catch (RuntimeException e) {
            return "DOWN";
        }
    }
}
