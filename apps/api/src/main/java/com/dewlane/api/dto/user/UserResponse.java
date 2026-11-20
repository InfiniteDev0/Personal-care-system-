package com.dewlane.api.dto.user;

import com.dewlane.api.model.entity.Role;
import com.dewlane.api.model.entity.User;

/** The short "who am I" card. Never includes the password hash. */
public record UserResponse(Long id, String name, String email, Role role, String avatarUrl) {

    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getName(), u.getEmail(), u.getRole(), u.getAvatarUrl());
    }
}
