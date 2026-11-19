package com.dewlane.api.controller;

import java.time.Instant;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The "we're open" sign on the kitchen door. The Next.js app and our scripts
 * call GET /api/health to check the Java API is running.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

	@GetMapping("/health")
	public Map<String, Object> health() {
		return Map.of(
				"status", "UP",
				"service", "dewlane-api",
				"time", Instant.now().toString());
	}
}
