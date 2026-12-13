package com.finwise.backend.repository;

import com.finwise.backend.model.FinancialGoalDocument;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface FinancialGoalRepository extends MongoRepository<FinancialGoalDocument, ObjectId> {

    List<FinancialGoalDocument> findByUserId(ObjectId userId);

    Optional<FinancialGoalDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
