package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.model.BudgetDocument;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import com.finwise.backend.repository.BudgetRepository;
import com.finwise.backend.repository.TransactionRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/**
 * Unit tests for BudgetService, focused on exact-category spent calculations (fix #4).
 */
@ExtendWith(MockitoExtension.class)
class BudgetServiceTest {

    @Mock
    private BudgetRepository budgetRepository;

    @Mock
    private TransactionRepository transactionRepository;

    private BudgetService budgetService;

    @BeforeEach
    void setUp() {
        budgetService = new BudgetService(budgetRepository, transactionRepository);
    }

    /**
     * Verifies that calculateExpenseSum uses exact (case-sensitive) category matching,
     * as required by database v2.1 contract (DATA-MODEL §B).
     * A transaction with category "groceries" must NOT count toward a budget for "Groceries".
     */
    @Test
    void calculateExpenseSum_usesExactCategoryMatch_notCaseInsensitive() {
        ObjectId userId = new ObjectId();
        String budgetCategory = "Groceries";
        String periodKey = "2025-12";

        TransactionDocument matchingTx = new TransactionDocument();
        matchingTx.setUserId(userId);
        matchingTx.setType(TransactionType.EXPENSE);
        matchingTx.setCategory("Groceries");
        matchingTx.setAmount(new BigDecimal("120.00"));
        matchingTx.setDate(LocalDate.of(2025, 12, 10));

        // Only the exact-match method should be called; it returns one transaction.
        when(transactionRepository.findByUserIdAndTypeAndCategoryAndDateBetween(
                eq(userId),
                eq(TransactionType.EXPENSE),
                eq("Groceries"),
                eq(LocalDate.of(2025, 12, 1)),
                eq(LocalDate.of(2025, 12, 31))
        )).thenReturn(List.of(matchingTx));

        BigDecimal result = budgetService.calculateExpenseSum(userId, budgetCategory, periodKey);

        assertEquals(new BigDecimal("120.00"), result);
        // Confirm the exact-match repository method was invoked (not the IgnoreCase variant)
        verify(transactionRepository).findByUserIdAndTypeAndCategoryAndDateBetween(
                eq(userId),
                eq(TransactionType.EXPENSE),
                eq("Groceries"),
                eq(LocalDate.of(2025, 12, 1)),
                eq(LocalDate.of(2025, 12, 31))
        );
    }

    /**
     * Verifies that recomputeSpent sums only the exact-category transactions and persists the result.
     */
    @Test
    void recomputeSpent_writesExactCategorySum_toRepository() {
        ObjectId userId = new ObjectId();
        String category = "Dining";
        String periodKey = "2025-11";

        BudgetDocument budget = new BudgetDocument();
        budget.setId(new ObjectId());
        budget.setUserId(userId);
        budget.setCategory(category);
        budget.setLimitAmount(new BigDecimal("300.00"));
        budget.setSpent(BigDecimal.ZERO);
        budget.setPeriodKey(periodKey);

        when(budgetRepository.findByUserIdAndCategoryIgnoreCaseAndPeriodKey(userId, category, periodKey))
                .thenReturn(Optional.of(budget));

        TransactionDocument tx1 = new TransactionDocument();
        tx1.setAmount(new BigDecimal("45.50"));
        TransactionDocument tx2 = new TransactionDocument();
        tx2.setAmount(new BigDecimal("32.00"));

        when(transactionRepository.findByUserIdAndTypeAndCategoryAndDateBetween(
                eq(userId),
                eq(TransactionType.EXPENSE),
                eq(category),
                any(LocalDate.class),
                any(LocalDate.class)
        )).thenReturn(List.of(tx1, tx2));

        when(budgetRepository.save(any(BudgetDocument.class))).thenAnswer(inv -> inv.getArgument(0));

        budgetService.recomputeSpent(userId, category, periodKey);

        verify(budgetRepository).save(budget);
        assertEquals(new BigDecimal("77.50"), budget.getSpent());
    }

    /**
     * Verifies calculateExpenseSum returns zero when no matching transactions exist.
     */
    @Test
    void calculateExpenseSum_returnsZero_whenNoMatchingTransactions() {
        ObjectId userId = new ObjectId();

        when(transactionRepository.findByUserIdAndTypeAndCategoryAndDateBetween(
                any(), any(), any(), any(), any()
        )).thenReturn(List.of());

        BigDecimal result = budgetService.calculateExpenseSum(userId, "Transport", "2025-10");

        assertEquals(new BigDecimal("0.00"), result);
    }
}
