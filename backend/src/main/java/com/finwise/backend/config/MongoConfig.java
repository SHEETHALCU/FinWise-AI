package com.finwise.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.data.mongodb.config.EnableMongoAuditing;
import org.springframework.data.mongodb.core.convert.DbRefResolver;
import org.springframework.data.mongodb.core.convert.DefaultDbRefResolver;
import org.springframework.data.mongodb.core.convert.DefaultMongoTypeMapper;
import org.springframework.data.mongodb.core.convert.MappingMongoConverter;
import org.springframework.data.mongodb.core.mapping.MongoMappingContext;

/**
 * MongoDB configuration.
 *
 * <p>Enables automatic population of {@code @CreatedDate} / {@code @LastModifiedDate} audit fields
 * and suppresses Spring Data's {@code _class} type-metadata field from every persisted document,
 * as required by the FinWise database integration contract (SPRING-DATA-MONGODB.md).
 */
@Configuration
@EnableMongoAuditing
public class MongoConfig {

    /**
     * Overrides the default {@link MappingMongoConverter} to install a
     * {@link DefaultMongoTypeMapper} with a {@code null} type key, which prevents Spring Data
     * MongoDB from writing the {@code _class} discriminator field into documents.
     * Auditing is preserved because {@code @EnableMongoAuditing} is still active.
     */
    @Bean
    public MappingMongoConverter mappingMongoConverter(
            MongoDatabaseFactory databaseFactory,
            MongoMappingContext mappingContext
    ) {
        DbRefResolver dbRefResolver = new DefaultDbRefResolver(databaseFactory);
        MappingMongoConverter converter = new MappingMongoConverter(dbRefResolver, mappingContext);
        converter.setTypeMapper(new DefaultMongoTypeMapper(null));
        return converter;
    }
}
