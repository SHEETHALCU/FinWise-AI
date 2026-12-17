package com.finwise.backend.controller;

import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.dto.UserDtos.UpdatePreferencesRequest;
import com.finwise.backend.dto.UserDtos.UpdateProfileRequest;
import com.finwise.backend.model.UserPreferences;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for reading and updating the authenticated user's profile and preferences.
 */
@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> getProfile() {
        return ResponseEntity.ok(userService.getProfile(SecurityUtils.getAuthenticatedUserId()));
    }

    @PutMapping("/me")
    public ResponseEntity<UserProfileResponse> updateProfile(
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(
                userService.updateProfile(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @PatchMapping("/me/preferences")
    public ResponseEntity<UserPreferences> updatePreferences(
            @Valid @RequestBody UpdatePreferencesRequest request
    ) {
        return ResponseEntity.ok(
                userService.updatePreferences(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }
}
