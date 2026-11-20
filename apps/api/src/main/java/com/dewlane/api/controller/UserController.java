package com.dewlane.api.controller;

import com.dewlane.api.dto.user.ProfileResponse;
import com.dewlane.api.dto.user.UpdateProfileRequest;
import com.dewlane.api.security.AuthUser;
import com.dewlane.api.service.ProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Profile")
@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserController {

    private final ProfileService profiles;

    @Operation(summary = "My profile: demographics, beauty profile, tenure, devices, order totals")
    @GetMapping("/me")
    public ProfileResponse me(@AuthenticationPrincipal AuthUser me) {
        return profiles.get(me.id());
    }

    @Operation(summary = "Update my profile (only the fields sent are changed)")
    @PatchMapping("/me")
    public ProfileResponse update(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody UpdateProfileRequest req) {
        return profiles.update(me.id(), req);
    }
}
