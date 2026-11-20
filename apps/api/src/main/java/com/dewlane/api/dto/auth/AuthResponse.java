package com.dewlane.api.dto.auth;

import com.dewlane.api.dto.user.UserResponse;

/** The wristband (token) and who it belongs to. */
public record AuthResponse(String token, String tokenType, long expiresIn, UserResponse user) {
}
