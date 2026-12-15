package com.finwise.backend.repository;

import com.finwise.backend.model.SubscriptionDocument;
import com.finwise.backend.model.SubscriptionStatus;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface SubscriptionRepository extends MongoRepository<SubscriptionDocument, ObjectId> {

    List<SubscriptionDocument> findByUserIdOrderByNextRenewalDateAsc(ObjectId userId);

    List<SubscriptionDocument> findByUserIdAndStatus(ObjectId userId, SubscriptionStatus status);

    Optional<SubscriptionDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    Optional<SubscriptionDocument> findByUserIdAndNameIgnoreCase(ObjectId userId, String name);

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
