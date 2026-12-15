package com.finwise.backend.service;

import com.finwise.backend.dto.HealthResponse;
import com.mongodb.MongoException;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

/**
 * Checks application health and live MongoDB connectivity.
 */
@Service
public class HealthService {

    private static final Logger log = LoggerFactory.getLogger(HealthService.class);
    private static final Document PING_COMMAND = new Document("ping", 1);

    private final MongoTemplate mongoTemplate;
    private final String serviceName;

    public HealthService(
            MongoTemplate mongoTemplate,
            @Value("${spring.application.name:finwise-backend}") String serviceName
    ) {
        this.mongoTemplate = mongoTemplate;
        this.serviceName = serviceName;
    }

    public HealthResponse checkHealth() {
        try {
            Document result = mongoTemplate.executeCommand(PING_COMMAND);
            if (isPingOk(result)) {
                return HealthResponse.healthy(serviceName);
            }
            log.warn("MongoDB ping returned non-ok response");
            return HealthResponse.degraded(serviceName);
        } catch (DataAccessException | MongoException ex) {
            log.warn("MongoDB health check failed due to {}", ex.getClass().getSimpleName());
            return HealthResponse.degraded(serviceName);
        }
    }

    private boolean isPingOk(Document result) {
        if (result == null) {
            return false;
        }
        Object ok = result.get("ok");
        return ok instanceof Number number && Double.compare(number.doubleValue(), 1.0) == 0;
    }
}
