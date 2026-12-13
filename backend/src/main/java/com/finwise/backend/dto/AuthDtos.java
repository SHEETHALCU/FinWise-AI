package com.finwise.backend.dto;

import com.finwise.backend.model.UserDocument;
import com.finwise.backend.model.UserPreferences;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * Request and response DTOs for authentication endpoints.
 */
public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 100, message = "Name must be at most 100 characters")
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Email must be valid")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 100, message = "Password must be between 8 and 100 characters")
            String password
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Email must be valid")
            String email,

            @NotBlank(message = "Password is required")
            String password
    ) {
    }

    public record UserProfileResponse(
            String id,
            String name,
            String email,
            BigDecimal monthlyIncomeTarget,
            String accountRole,
            String plan,
            String role,
            UserPreferences settings,
            Instant createdAt
    ) {
        public static UserProfileResponse from(UserDocument user) {
            return new UserProfileResponse(
                    user.getId() != null ? user.getId().toHexString() : null,
                    user.getName(),
                    user.getEmail(),
                    user.getMonthlyIncomeTarget(),
                    user.getRole(),   // accountRole ← users.role (auth: "user" | "admin")
                    user.getPlan(),   // plan ← users.plan (product tier)
                    user.getPlan(),   // role (legacy UI field) ← users.plan
                    user.getPreferences(),
                    user.getCreatedAt()
            );
        }
    }

    public record AuthResponse(
            String token,
            String tokenType,
            long expiresIn,
            UserProfileResponse user
    ) {
    }
}
