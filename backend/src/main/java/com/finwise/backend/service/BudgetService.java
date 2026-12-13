package com.finwise.backend.service;

import com.finwise.backend.dto.BudgetDtos.BudgetResponse;
import com.finwise.backend.dto.BudgetDtos.CreateBudgetRequest;
import com.finwise.backend.dto.BudgetDtos.UpdateBudgetRequest;
import com.finwise.backend.exception.ConflictException;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.BudgetDocument;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import com.finwise.backend.repository.BudgetRepository;
import com.finwise.backend.repository.TransactionRepository;
import com.finwise.backend.util.DomainUtils;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/**
 * Manages user budgets and deterministic recomputation of spent totals from expense transactions.
 */
@Service
public class BudgetService {

    private final BudgetRepository budgetRepository;
    private final TransactionRepository transactionRepository;

    public BudgetService(
            BudgetRepository budgetRepository,
            TransactionRepository transactionRepository
    ) {
        this.budgetRepository = budgetRepository;
        this.transactionRepository = transactionRepository;
    }

    public List<BudgetResponse> listBudgets(ObjectId userId, String periodKey, String period) {
        List<BudgetDocument> docs;
        if ((periodKey != null && !periodKey.isBlank()) || (period != null && !period.isBlank())) {
            String resolvedKey = DomainUtils.resolvePeriodKey(periodKey, period);
            docs = budgetRepository.findByUserIdAndPeriodKey(userId, resolvedKey);
        } else {
            docs = budgetRepository.findByUserId(userId);
        }
        return docs.stream().map(BudgetResponse::from).toList();
    }

    public BudgetResponse getBudget(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "budget");
        BudgetDocument doc = budgetRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Budget not found"));
        return BudgetResponse.from(doc);
    }

    public BudgetResponse createBudget(ObjectId userId, CreateBudgetRequest request) {
        String category = request.category().trim();
        String periodKey = DomainUtils.resolvePeriodKey(request.periodKey(), request.period());
        String displayPeriod = DomainUtils.formatDisplayPeriod(periodKey, request.period());

        budgetRepository.findByUserIdAndCategoryIgnoreCaseAndPeriodKey(userId, category, periodKey)
                .ifPresent(existing -> {
                    throw new ConflictException(
                            "Budget already exists for category '" + category + "' and period " + periodKey
                    );
                });

        BudgetDocument doc = new BudgetDocument();
        doc.setUserId(userId);
        doc.setCategory(category);
        doc.setLimitAmount(DomainUtils.scaleMoney(request.limit()));
        doc.setPeriodKey(periodKey);
        doc.setPeriod(displayPeriod);
        doc.setSpent(calculateExpenseSum(userId, category, periodKey));

        try {
            return BudgetResponse.from(budgetRepository.save(doc));
        } catch (DuplicateKeyException ex) {
            throw new ConflictException(
                    "Budget already exists for category '" + category + "' and period " + periodKey
            );
        }
    }

    public BudgetResponse updateBudget(ObjectId userId, String rawId, UpdateBudgetRequest request) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "budget");
        BudgetDocument doc = budgetRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Budget not found"));

        String category = request.category().trim();
        String periodKey = DomainUtils.resolvePeriodKey(request.periodKey(), request.period());
        String displayPeriod = DomainUtils.formatDisplayPeriod(periodKey, request.period());

        budgetRepository.findByUserIdAndCategoryIgnoreCaseAndPeriodKey(userId, category, periodKey)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException(
                            "Budget already exists for category '" + category + "' and period " + periodKey
                    );
                });

        doc.setCategory(category);
        doc.setLimitAmount(DomainUtils.scaleMoney(request.limit()));
        doc.setPeriodKey(periodKey);
        doc.setPeriod(displayPeriod);
        doc.setSpent(calculateExpenseSum(userId, category, periodKey));

        try {
            return BudgetResponse.from(budgetRepository.save(doc));
        } catch (DuplicateKeyException ex) {
            throw new ConflictException(
                    "Budget already exists for category '" + category + "' and period " + periodKey
            );
        }
    }

    public void deleteBudget(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "budget");
        long deleted = budgetRepository.deleteByIdAndUserId(id, userId);
        if (deleted == 0) {
            throw new ResourceNotFoundException("Budget not found");
        }
    }

    /**
     * Recomputes spent from all matching expense transactions for the given user, category, and periodKey.
     */
    public void recomputeSpent(ObjectId userId, String category, String periodKey) {
        if (userId == null || category == null || category.isBlank() || periodKey == null) {
            return;
        }
        budgetRepository.findByUserIdAndCategoryIgnoreCaseAndPeriodKey(userId, category.trim(), periodKey)
                .ifPresent(budget -> {
                    BigDecimal total = calculateExpenseSum(userId, budget.getCategory(), periodKey);
                    budget.setSpent(total);
                    budgetRepository.save(budget);
                });
    }

    public BigDecimal calculateExpenseSum(ObjectId userId, String category, String periodKey) {
        YearMonth ym = YearMonth.parse(periodKey);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        // Exact category match required by database v2.1 contract (DATA-MODEL §B):
        // spent = SUM(amount) WHERE category = budget.category (case-sensitive)
        List<TransactionDocument> expenses = transactionRepository
                .findByUserIdAndTypeAndCategoryAndDateBetween(
                        userId,
                        TransactionType.EXPENSE,
                        category,
                        start,
                        end
                );

        BigDecimal total = BigDecimal.ZERO;
        for (TransactionDocument tx : expenses) {
            if (tx.getAmount() != null) {
                total = total.add(tx.getAmount());
            }
        }
        return DomainUtils.scaleMoney(total);
    }
}
