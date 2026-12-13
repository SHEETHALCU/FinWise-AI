package com.finwise.backend.repository;

import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface TransactionRepository extends MongoRepository<TransactionDocument, ObjectId> {

    List<TransactionDocument> findByUserIdOrderByDateDesc(ObjectId userId);

    List<TransactionDocument> findByUserIdAndDateBetweenOrderByDateDesc(
            ObjectId userId,
            LocalDate from,
            LocalDate to
    );

    List<TransactionDocument> findByUserIdAndTypeAndCategoryIgnoreCaseAndDateBetween(
            ObjectId userId,
            TransactionType type,
            String category,
            LocalDate from,
            LocalDate to
    );

    List<TransactionDocument> findByUserIdAndTypeAndCategoryAndDateBetween(
            ObjectId userId,
            TransactionType type,
            String category,
            LocalDate from,
            LocalDate to
    );

    List<TransactionDocument> findByUserIdAndCategoryIgnoreCaseOrderByDateDesc(
            ObjectId userId,
            String category
    );

    Optional<TransactionDocument> findByIdAndUserId(ObjectId id, ObjectId userId);

    long deleteByIdAndUserId(ObjectId id, ObjectId userId);
}
