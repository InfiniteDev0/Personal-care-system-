package com.dewlane.api.security;

import com.dewlane.api.model.entity.Role;
import java.io.Serializable;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

/**
 * Read from the JWT wristband on every request (JwtAuthFilter).
 * Controllers receive it with @AuthenticationPrincipal AuthUser me.
 */
public record AuthUser(Long id, String email, Role role) implements Serializable {

    /** Spring Security checks roles as "ROLE_ADMIN" / "ROLE_CUSTOMER". */
    public List<GrantedAuthority> authorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
