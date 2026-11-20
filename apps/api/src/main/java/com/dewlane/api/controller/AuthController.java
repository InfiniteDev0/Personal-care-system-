package com.dewlane.api.controller;

import com.dewlane.api.dto.auth.AuthResponse;
import com.dewlane.api.dto.auth.LoginRequest;
import com.dewlane.api.dto.auth.RegisterRequest;
import com.dewlane.api.dto.user.UserResponse;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Auth", description = "Sign up, log in, who am I")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService auth;

    @Operation(summary = "Create a customer account (returns a token)")
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent,
            @RequestHeader(value = "X-Device-Id", required = false) String deviceId) {
        return auth.register(req, userAgent, deviceId);
    }

    @Operation(summary = "Log in (returns a token; records the device)")
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent,
            @RequestHeader(value = "X-Device-Id", required = false) String deviceId) {
        return auth.login(req, userAgent, deviceId);
    }

    @Operation(summary = "Who am I")
    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal AuthUser me) {
        return auth.me(me.id());
    }
}
