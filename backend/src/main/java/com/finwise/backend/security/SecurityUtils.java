package com.finwise.backend.security;

import com.finwise.backend.exception.UnauthorizedException;
import org.bson.types.ObjectId;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Helper to resolve the authenticated user's ObjectId from Spring SecurityContext.
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static ObjectId getAuthenticatedUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new UnauthorizedException("Authentication is required");
        }
        Object principal = authentication.getPrincipal();
        if (principal instanceof UserPrincipal userPrincipal && userPrincipal.getId() != null) {
            return userPrincipal.getId();
        }
        throw new UnauthorizedException("Invalid authentication principal");
    }
}
