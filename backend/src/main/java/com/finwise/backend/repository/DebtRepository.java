package com.finwise.backend.repository;

import com.finwise.backend.model.DebtDocument;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface DebtRepository extends MongoRepository<DebtDocument, ObjectId> {

    List<DebtDocument> findByUserId(ObjectId userId);

    Optional<DebtDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
