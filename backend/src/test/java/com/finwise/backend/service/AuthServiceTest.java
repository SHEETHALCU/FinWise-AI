package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.AuthDtos.AuthResponse;
import com.finwise.backend.dto.AuthDtos.LoginRequest;
import com.finwise.backend.dto.AuthDtos.RegisterRequest;
import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.exception.ConflictException;
import com.finwise.backend.exception.UnauthorizedException;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtProperties;
import com.finwise.backend.security.JwtService;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        jwtService = new JwtService(new JwtProperties(
                "finwise-test-jwt-secret-key-at-least-32-bytes-long-12345",
                86_400_000L
        ));
        authService = new AuthService(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void register_hashesPasswordWithBCryptAndNormalizesEmailAndReturnsJwt() {
        when(userRepository.existsByEmailIgnoreCase("aarav@finwise.ai")).thenReturn(false);
        when(userRepository.save(any(UserDocument.class))).thenAnswer(invocation -> {
            UserDocument doc = invocation.getArgument(0);
            doc.setId(new ObjectId());
            return doc;
        });

        AuthResponse response = authService.register(
                new RegisterRequest("  Aarav Sharma  ", "Aarav@FinWise.ai ", "StrongPass123!")
        );

        ArgumentCaptor<UserDocument> captor = ArgumentCaptor.forClass(UserDocument.class);
        verify(userRepository).save(captor.capture());
        UserDocument saved = captor.getValue();

        assertEquals("aarav@finwise.ai", saved.getEmail());
        assertEquals("Aarav Sharma", saved.getName());
        assertNotEquals("StrongPass123!", saved.getPasswordHash());
        assertTrue(passwordEncoder.matches("StrongPass123!", saved.getPasswordHash()));

        assertNotNull(response.token());
        assertEquals("Bearer", response.tokenType());
        assertTrue(jwtService.isTokenValid(response.token()));
        assertEquals(saved.getId(), jwtService.extractUserId(response.token()));
        assertEquals("aarav@finwise.ai", response.user().email());
    }

    @Test
    void register_whenEmailAlreadyRegistered_throwsConflictException() {
        when(userRepository.existsByEmailIgnoreCase("aarav@finwise.ai")).thenReturn(true);

        assertThrows(
                ConflictException.class,
                () -> authService.register(new RegisterRequest("Aarav", "aarav@finwise.ai", "StrongPass123!"))
        );
    }

    @Test
    void login_withValidCredentials_returnsAuthResponse() {
        ObjectId userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Aarav");
        user.setEmail("aarav@finwise.ai");
        user.setPasswordHash(passwordEncoder.encode("StrongPass123!"));

        when(userRepository.findByEmailIgnoreCase("aarav@finwise.ai")).thenReturn(Optional.of(user));

        AuthResponse response = authService.login(new LoginRequest("Aarav@FinWise.ai", "StrongPass123!"));

        assertEquals(userId.toHexString(), response.user().id());
        assertTrue(jwtService.isTokenValid(response.token()));
    }

    @Test
    void login_withWrongPassword_throwsUnauthorizedException() {
        UserDocument user = new UserDocument();
        user.setId(new ObjectId());
        user.setEmail("aarav@finwise.ai");
        user.setPasswordHash(passwordEncoder.encode("CorrectPass123!"));

        when(userRepository.findByEmailIgnoreCase("aarav@finwise.ai")).thenReturn(Optional.of(user));

        assertThrows(
                UnauthorizedException.class,
                () -> authService.login(new LoginRequest("aarav@finwise.ai", "WrongPass!"))
        );
    }

    @Test
    void getCurrentUser_returnsProfileMappedFromAuthenticatedId() {
        ObjectId userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Aarav");
        user.setEmail("aarav@finwise.ai");

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        UserProfileResponse profile = authService.getCurrentUser(userId);

        assertEquals(userId.toHexString(), profile.id());
        assertEquals("Aarav", profile.name());
        assertEquals("aarav@finwise.ai", profile.email());
    }
}
