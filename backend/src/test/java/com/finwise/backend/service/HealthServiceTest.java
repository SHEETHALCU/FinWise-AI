package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.HealthResponse;
import com.mongodb.MongoTimeoutException;
import com.mongodb.ServerAddress;
import com.mongodb.connection.ClusterDescription;
import com.mongodb.connection.ClusterType;
import com.mongodb.connection.ClusterConnectionMode;
import java.util.List;
import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.data.mongodb.core.MongoTemplate;

@ExtendWith(MockitoExtension.class)
class HealthServiceTest {

    @Mock
    private MongoTemplate mongoTemplate;

    private HealthService healthService;

    @BeforeEach
    void setUp() {
        healthService = new HealthService(mongoTemplate, "finwise-backend");
    }

    @Test
    void checkHealth_whenMongoPingSucceeds_returnsHealthyResponse() {
        when(mongoTemplate.executeCommand(new Document("ping", 1)))
                .thenReturn(new Document("ok", 1.0));

        HealthResponse response = healthService.checkHealth();

        assertEquals("ok", response.status());
        assertEquals("ok", response.db());
        assertEquals("finwise-backend", response.service());
        assertNotNull(response.timestamp());
        verify(mongoTemplate).executeCommand(new Document("ping", 1));
    }

    @Test
    void checkHealth_whenDataAccessExceptionThrown_returnsDegradedWithoutSensitiveDetails() {
        when(mongoTemplate.executeCommand(any(Document.class)))
                .thenThrow(new DataAccessResourceFailureException(
                        "Cannot connect to mongodb://user:secret@internal-host:27017/finwise"
                ));

        HealthResponse response = healthService.checkHealth();

        assertEquals("degraded", response.status());
        assertEquals("error", response.db());
        assertEquals("finwise-backend", response.service());
        assertNotNull(response.timestamp());
        assertFalse(response.toString().contains("secret"));
        assertFalse(response.toString().contains("internal-host"));
    }

    @Test
    void checkHealth_whenMongoTimeoutExceptionThrown_returnsDegradedResponse() {
        ClusterDescription emptyCluster = new ClusterDescription(
                ClusterConnectionMode.SINGLE,
                ClusterType.UNKNOWN,
                List.of()
        );
        when(mongoTemplate.executeCommand(any(Document.class)))
                .thenThrow(new MongoTimeoutException("Timed out connecting to " + new ServerAddress()));

        HealthResponse response = healthService.checkHealth();

        assertEquals("degraded", response.status());
        assertEquals("error", response.db());
        assertEquals("finwise-backend", response.service());
        assertNotNull(response.timestamp());
        assertNotNull(emptyCluster);
    }

    @Test
    void checkHealth_whenPingReturnsNonOkValue_returnsDegradedResponse() {
        when(mongoTemplate.executeCommand(new Document("ping", 1)))
                .thenReturn(new Document("ok", 0.0));

        HealthResponse response = healthService.checkHealth();

        assertEquals("degraded", response.status());
        assertEquals("error", response.db());
        assertEquals("finwise-backend", response.service());
    }

    @Test
    void checkHealth_whenUnexpectedNonMongoExceptionThrown_propagatesException() {
        when(mongoTemplate.executeCommand(any(Document.class)))
                .thenThrow(new IllegalStateException("Unexpected programming error"));

        assertThrows(IllegalStateException.class, () -> healthService.checkHealth());
    }
}
