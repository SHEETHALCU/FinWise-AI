package com.finwise.backend.repository;

import com.finwise.backend.model.BudgetDocument;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface BudgetRepository extends MongoRepository<BudgetDocument, ObjectId> {

    List<BudgetDocument> findByUserId(ObjectId userId);

    List<BudgetDocument> findByUserIdAndPeriod(ObjectId userId, String period);

    Optional<BudgetDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    Optional<BudgetDocument> findByUserIdAndCategoryIgnoreCaseAndPeriod(
            ObjectId userId,
            String category,
            String period
    );

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
