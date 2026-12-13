package com.finwise.backend.repository;

import com.finwise.backend.model.AssistantSessionDocument;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface AssistantSessionRepository extends MongoRepository<AssistantSessionDocument, ObjectId> {

    List<AssistantSessionDocument> findByUserIdOrderByUpdatedAtDesc(ObjectId userId);

    Optional<AssistantSessionDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
