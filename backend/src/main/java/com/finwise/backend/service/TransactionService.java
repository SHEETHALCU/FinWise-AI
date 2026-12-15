package com.finwise.backend.service;

import com.finwise.backend.dto.TransactionDtos.CreateTransactionRequest;
import com.finwise.backend.dto.TransactionDtos.TransactionResponse;
import com.finwise.backend.dto.TransactionDtos.UpdateTransactionRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import com.finwise.backend.repository.TransactionRepository;
import com.finwise.backend.util.DomainUtils;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.stereotype.Service;

/**
 * Manages user transactions and triggers budget spent recomputation on every expense write.
 *
 * <p>Budget recomputation rules (DATA-MODEL §B):
 * <ul>
 *   <li>Create expense → recompute its (category, periodKey)</li>
 *   <li>Create income → no recomputation</li>
 *   <li>Update expense→expense → recompute old key; also recompute new key when category or date changed</li>
 *   <li>Update expense→income → recompute old key only</li>
 *   <li>Update income→expense → recompute new key only</li>
 *   <li>Update income→income → no recomputation</li>
 *   <li>Delete expense → recompute its (category, periodKey)</li>
 *   <li>Delete income → no recomputation</li>
 * </ul>
 */
@Service
public class TransactionService {

    private final TransactionRepository transactionRepository;
    private final BudgetService budgetService;

    public TransactionService(
            TransactionRepository transactionRepository,
            BudgetService budgetService
    ) {
        this.transactionRepository = transactionRepository;
        this.budgetService = budgetService;
    }

    public List<TransactionResponse> listTransactions(ObjectId userId) {
        return transactionRepository.findByUserIdOrderByDateDesc(userId)
                .stream()
                .map(TransactionResponse::from)
                .toList();
    }

    public TransactionResponse getTransaction(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "transaction");
        TransactionDocument doc = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found"));
        return TransactionResponse.from(doc);
    }

    public TransactionResponse createTransaction(ObjectId userId, CreateTransactionRequest request) {
        TransactionDocument doc = new TransactionDocument();
        doc.setUserId(userId);
        doc.setMerchant(request.merchant().trim());
        doc.setAmount(DomainUtils.scaleMoney(request.amount()));
        doc.setType(request.type());
        doc.setCategory(request.category().trim());
        doc.setDate(request.date());
        doc.setNotes(request.notes() != null ? request.notes().trim() : null);

        TransactionDocument saved = transactionRepository.save(doc);

        if (saved.getType() == TransactionType.EXPENSE) {
            budgetService.recomputeSpent(
                    userId,
                    saved.getCategory(),
                    DomainUtils.toPeriodKey(saved.getDate())
            );
        }

        return TransactionResponse.from(saved);
    }

    public TransactionResponse updateTransaction(
            ObjectId userId,
            String rawId,
            UpdateTransactionRequest request
    ) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "transaction");
        TransactionDocument doc = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found"));

        // Capture old state before mutation
        TransactionType oldType = doc.getType();
        String oldCategory = doc.getCategory();
        String oldPeriodKey = DomainUtils.toPeriodKey(doc.getDate());

        doc.setMerchant(request.merchant().trim());
        doc.setAmount(DomainUtils.scaleMoney(request.amount()));
        doc.setType(request.type());
        doc.setCategory(request.category().trim());
        doc.setDate(request.date());
        doc.setNotes(request.notes() != null ? request.notes().trim() : null);

        TransactionDocument saved = transactionRepository.save(doc);

        TransactionType newType = saved.getType();
        String newCategory = saved.getCategory();
        String newPeriodKey = DomainUtils.toPeriodKey(saved.getDate());

        boolean wasExpense = oldType == TransactionType.EXPENSE;
        boolean isExpense = newType == TransactionType.EXPENSE;

        if (wasExpense && isExpense) {
            // Always recompute the old key (transaction data moved out of it or changed in it).
            budgetService.recomputeSpent(userId, oldCategory, oldPeriodKey);
            // Recompute new key only when it differs — avoids a redundant second call on
            // amount-only changes where old and new key are identical.
            if (!oldCategory.equals(newCategory) || !oldPeriodKey.equals(newPeriodKey)) {
                budgetService.recomputeSpent(userId, newCategory, newPeriodKey);
            }
        } else if (wasExpense) {
            // expense → income: old budget bucket lost this transaction
            budgetService.recomputeSpent(userId, oldCategory, oldPeriodKey);
        } else if (isExpense) {
            // income → expense: new budget bucket gained this transaction
            budgetService.recomputeSpent(userId, newCategory, newPeriodKey);
        }
        // income → income: no budget impact

        return TransactionResponse.from(saved);
    }

    public void deleteTransaction(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "transaction");
        // Load first so we know the type/category/date before the row is gone.
        TransactionDocument doc = transactionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found"));

        String category = doc.getCategory();
        String periodKey = DomainUtils.toPeriodKey(doc.getDate());
        TransactionType type = doc.getType();

        transactionRepository.deleteByIdAndUserId(id, userId);

        if (type == TransactionType.EXPENSE) {
            budgetService.recomputeSpent(userId, category, periodKey);
        }
    }
}
