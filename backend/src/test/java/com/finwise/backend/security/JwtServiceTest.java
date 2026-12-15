package com.finwise.backend.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.finwise.backend.model.UserDocument;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private static final String TEST_SECRET =
            "finwise-test-jwt-secret-key-at-least-32-bytes-long-12345";

    @Test
    void generateAndValidateToken_succeedsAndExtractsUserId() {
        JwtService jwtService = new JwtService(new JwtProperties(TEST_SECRET, 3_600_000L));
        ObjectId userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setEmail("alex@finwise.ai");

        String token = jwtService.generateToken(user);

        assertTrue(jwtService.isTokenValid(token));
        assertEquals(userId, jwtService.extractUserId(token));
        assertEquals(3600L, jwtService.getExpirationSeconds());
    }

    @Test
    void isTokenValid_whenTamperedOrMalformed_returnsFalse() {
        JwtService jwtService = new JwtService(new JwtProperties(TEST_SECRET, 3_600_000L));
        UserDocument user = new UserDocument();
        user.setId(new ObjectId());
        user.setEmail("alex@finwise.ai");

        String token = jwtService.generateToken(user);
        String tampered = token.substring(0, token.length() - 4) + "xxxx";

        assertFalse(jwtService.isTokenValid(tampered));
        assertFalse(jwtService.isTokenValid("not.a.jwt"));
    }

    @Test
    void isTokenValid_whenExpired_returnsFalse() {
        JwtService jwtService = new JwtService(new JwtProperties(TEST_SECRET, -1000L));
        UserDocument user = new UserDocument();
        user.setId(new ObjectId());
        user.setEmail("alex@finwise.ai");

        String expiredToken = jwtService.generateToken(user);

        assertFalse(jwtService.isTokenValid(expiredToken));
    }

    @Test
    void constructor_whenSecretTooShort_throwsIllegalArgumentException() {
        assertThrows(
                IllegalArgumentException.class,
                () -> new JwtService(new JwtProperties("short-secret", 3_600_000L))
        );
    }
}
