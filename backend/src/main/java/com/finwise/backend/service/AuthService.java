package com.finwise.backend.service;

import com.finwise.backend.dto.AuthDtos.AuthResponse;
import com.finwise.backend.dto.AuthDtos.LoginRequest;
import com.finwise.backend.dto.AuthDtos.RegisterRequest;
import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.exception.ConflictException;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.exception.UnauthorizedException;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.model.UserPreferences;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtService;
import java.math.BigDecimal;
import java.util.Locale;
import org.bson.types.ObjectId;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Handles user registration, login, BCrypt verification, and authenticated user lookup.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("Email is already registered");
        }

        UserDocument user = new UserDocument();
        user.setName(request.name().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setMonthlyIncomeTarget(BigDecimal.ZERO);
        user.setRole("user");
        user.setPlan("Personal Plan");
        user.setPreferences(new UserPreferences());

        UserDocument saved;
        try {
            saved = userRepository.save(user);
        } catch (DuplicateKeyException ex) {
            throw new ConflictException("Email is already registered");
        }

        return buildAuthResponse(saved);
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = normalizeEmail(request.email());
        UserDocument user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        return buildAuthResponse(user);
    }

    public UserProfileResponse getCurrentUser(ObjectId authenticatedUserId) {
        UserDocument user = userRepository.findById(authenticatedUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return UserProfileResponse.from(user);
    }

    private AuthResponse buildAuthResponse(UserDocument user) {
        String token = jwtService.generateToken(user);
        return new AuthResponse(
                token,
                "Bearer",
                jwtService.getExpirationSeconds(),
                UserProfileResponse.from(user)
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
