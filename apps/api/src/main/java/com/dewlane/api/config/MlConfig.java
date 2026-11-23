package com.dewlane.api.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Switches on the AI settings (app.ml.*) and the kitchen's alarm clock (@Scheduled jobs):
 * churn scoring every few hours and expiring old discount codes.
 */
@Configuration
@EnableScheduling
@EnableConfigurationProperties(MlProperties.class)
public class MlConfig {
}
