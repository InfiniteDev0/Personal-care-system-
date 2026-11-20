package com.dewlane.api.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Swagger UI at /swagger-ui.html: a test page for every endpoint.
 * Click "Authorize", paste the token from /api/auth/login, and the locked endpoints open.
 */
@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class OpenApiConfig {

    @Bean
    public OpenAPI dewlaneOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Dewlane API")
                        .version("1.0")
                        .description("Personal Care eCommerce: catalogue, bag, checkout, orders and the admin portal. "
                                + "Log in with POST /api/auth/login, then Authorize with the token."))
                .components(new Components().addSecuritySchemes("bearer",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList("bearer"));
    }
}
