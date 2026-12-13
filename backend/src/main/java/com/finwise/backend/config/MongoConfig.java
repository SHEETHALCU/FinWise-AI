package com.finwise.backend.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/**
 * Enables automatic population of @CreatedDate and @LastModifiedDate fields on MongoDB documents.
 */
@Configuration
@EnableMongoAuditing
public class MongoConfig {
}
