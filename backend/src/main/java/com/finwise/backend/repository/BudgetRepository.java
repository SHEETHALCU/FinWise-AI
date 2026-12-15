package com.finwise.backend.repository;

import com.finwise.backend.model.BudgetDocument;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface BudgetRepository extends MongoRepository<BudgetDocument, ObjectId> {

    List<BudgetDocument> findByUserId(ObjectId userId);

    List<BudgetDocument> findByUserIdAndPeriodKey(ObjectId userId, String periodKey);

    Optional<BudgetDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    Optional<BudgetDocument> findByUserIdAndCategoryIgnoreCaseAndPeriodKey(
            ObjectId userId,
            String category,
            String periodKey
    );

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
