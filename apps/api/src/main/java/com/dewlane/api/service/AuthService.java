package com.dewlane.api.service;

import com.dewlane.api.dto.auth.AuthResponse;
import com.dewlane.api.dto.auth.LoginRequest;
import com.dewlane.api.dto.auth.RegisterRequest;
import com.dewlane.api.dto.user.UserResponse;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.entity.Role;
import com.dewlane.api.model.entity.User;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.security.JwtService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The chef for sign-up and login.
 * @RequiredArgsConstructor (Lombok) writes a constructor for the final fields and Spring fills them in:
 * "dependency injection" — the chef is handed his tools instead of fetching them.
 */
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final DeviceService deviceService;

    @Transactional
    public AuthResponse register(RegisterRequest req, String userAgent, String deviceId) {
        String email = normalize(req.email());
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User user = new User();
        user.setName(req.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password())); // blend it: never store the plain password
        user.setRole(Role.CUSTOMER); // nobody can sign themselves up as admin
        user.setPhone(blankToNull(req.phone()));
        user.setCity(blankToNull(req.city()));
        user.setCountry(req.country() == null || req.country().isBlank() ? "Kenya" : req.country().trim());
        user.setGender(req.gender());
        user.setDateOfBirth(req.dateOfBirth());
        user.setSkinType(req.skinType());
        user.setHairType(req.hairType());
        user.setConcerns(req.concerns() == null ? new ArrayList<>() : new ArrayList<>(req.concerns()));
        user.setPreferredCategories(req.preferredCategories() == null ? new ArrayList<>() : new ArrayList<>(req.preferredCategories()));
        users.save(user);
        return startSession(user, userAgent, deviceId);
    }

    @Transactional
    public AuthResponse login(LoginRequest req, String userAgent, String deviceId) {
        // Same message for "no such email" and "wrong password": don't tell attackers which emails exist.
        User user = users.findByEmail(normalize(req.email()))
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> ApiException.unauthorized("Invalid email or password"));
        if (!user.isActive()) {
            throw ApiException.forbidden("This account has been disabled");
        }
        return startSession(user, userAgent, deviceId);
    }

    @Transactional(readOnly = true)
    public UserResponse me(Long userId) {
        return users.findById(userId).map(UserResponse::from)
                .orElseThrow(() -> ApiException.unauthorized("Please log in again"));
    }

    /** After a successful login or sign-up: note the time and device, then print the wristband. */
    private AuthResponse startSession(User user, String userAgent, String deviceId) {
        user.setLastLoginAt(Instant.now());
        users.save(user);
        if (user.getRole() == Role.CUSTOMER) {
            deviceService.recordLogin(user.getId(), userAgent, deviceId);
        }
        return new AuthResponse(jwtService.issue(user), "Bearer", jwtService.lifetimeSeconds(), UserResponse.from(user));
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
