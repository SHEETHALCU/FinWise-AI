package com.finwise.backend.repository;

import com.finwise.backend.model.AssistantMessageDocument;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface AssistantMessageRepository extends MongoRepository<AssistantMessageDocument, ObjectId> {

    List<AssistantMessageDocument> findByUserIdAndSessionIdOrderByCreatedAtAsc(
            ObjectId userId,
            ObjectId sessionId
    );

    long deleteByUserIdAndSessionId(ObjectId userId, ObjectId sessionId);
}
