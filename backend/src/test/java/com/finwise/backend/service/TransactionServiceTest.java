package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.TransactionDtos.CreateTransactionRequest;
import com.finwise.backend.dto.TransactionDtos.TransactionResponse;
import com.finwise.backend.dto.TransactionDtos.UpdateTransactionRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import com.finwise.backend.repository.TransactionRepository;
import java.math.BigDecimal;
import java.time.Instant;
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
 * Unit tests for TransactionService covering CRUD paths and all budget recomputation scenarios.
 */
@ExtendWith(MockitoExtension.class)
class TransactionServiceTest {

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private BudgetService budgetService;

    private TransactionService transactionService;

    @BeforeEach
    void setUp() {
        transactionService = new TransactionService(transactionRepository, budgetService);
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private TransactionDocument buildDoc(
            ObjectId userId,
            TransactionType type,
            String category,
            LocalDate date,
            String notes
    ) {
        TransactionDocument doc = new TransactionDocument();
        doc.setId(new ObjectId());
        doc.setUserId(userId);
        doc.setMerchant("Test Merchant");
        doc.setAmount(new BigDecimal("50.00"));
        doc.setType(type);
        doc.setCategory(category);
        doc.setDate(date);
        doc.setNotes(notes);
        doc.setCreatedAt(Instant.now());
        doc.setUpdatedAt(Instant.now());
        return doc;
    }

    private void stubSave() {
        when(transactionRepository.save(any(TransactionDocument.class)))
                .thenAnswer(inv -> {
                    TransactionDocument d = inv.getArgument(0);
                    if (d.getId() == null) {
                        d.setId(new ObjectId());
                    }
                    if (d.getCreatedAt() == null) {
                        d.setCreatedAt(Instant.now());
                    }
                    d.setUpdatedAt(Instant.now());
                    return d;
                });
    }

    // ── listTransactions ─────────────────────────────────────────────────────

    @Test
    void listTransactions_returnsMappedResponsesOrderedByDateDesc() {
        ObjectId userId = new ObjectId();
        TransactionDocument t1 = buildDoc(userId, TransactionType.EXPENSE, "Groceries",
                LocalDate.of(2025, 12, 15), null);
        TransactionDocument t2 = buildDoc(userId, TransactionType.INCOME, "Salary",
                LocalDate.of(2025, 12, 1), "December pay");

        when(transactionRepository.findByUserIdOrderByDateDesc(userId)).thenReturn(List.of(t1, t2));

        List<TransactionResponse> result = transactionService.listTransactions(userId);

        assertEquals(2, result.size());
        assertEquals(t1.getId().toHexString(), result.get(0).id());
        assertEquals(t2.getId().toHexString(), result.get(1).id());
        assertEquals("December pay", result.get(1).notes());
    }

    // ── getTransaction ───────────────────────────────────────────────────────

    @Test
    void getTransaction_whenFound_returnsMappedResponse() {
        ObjectId userId = new ObjectId();
        TransactionDocument doc = buildDoc(userId, TransactionType.EXPENSE, "Dining",
                LocalDate.of(2025, 12, 10), "lunch");
        when(transactionRepository.findByIdAndUserId(doc.getId(), userId))
                .thenReturn(Optional.of(doc));

        TransactionResponse result = transactionService.getTransaction(userId, doc.getId().toHexString());

        assertEquals(doc.getId().toHexString(), result.id());
        assertEquals("Dining", result.category());
        assertEquals("lunch", result.notes());
    }

    @Test
    void getTransaction_whenNotFound_throwsResourceNotFoundException() {
        ObjectId userId = new ObjectId();
        ObjectId txId = new ObjectId();
        when(transactionRepository.findByIdAndUserId(txId, userId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> transactionService.getTransaction(userId, txId.toHexString()));
    }

    @Test
    void getTransaction_withInvalidId_throwsBadRequestException() {
        ObjectId userId = new ObjectId();
        assertThrows(com.finwise.backend.exception.BadRequestException.class,
                () -> transactionService.getTransaction(userId, "not-a-valid-objectid"));
    }

    // ── createTransaction ────────────────────────────────────────────────────

    @Test
    void createTransaction_expense_recomputesBudgetForCategoryAndPeriod() {
        ObjectId userId = new ObjectId();
        stubSave();

        CreateTransactionRequest request = new CreateTransactionRequest(
                "Whole Foods", new BigDecimal("75.00"), TransactionType.EXPENSE,
                "Groceries", LocalDate.of(2025, 12, 10), "weekly shop"
        );

        TransactionResponse result = transactionService.createTransaction(userId, request);

        assertNotNull(result.id());
        assertEquals("Groceries", result.category());
        assertEquals("weekly shop", result.notes());
        verify(budgetService).recomputeSpent(userId, "Groceries", "2025-12");
    }

    @Test
    void createTransaction_income_doesNotRecomputeBudget() {
        ObjectId userId = new ObjectId();
        stubSave();

        CreateTransactionRequest request = new CreateTransactionRequest(
                "Employer", new BigDecimal("3000.00"), TransactionType.INCOME,
                "Salary", LocalDate.of(2025, 12, 1), null
        );

        transactionService.createTransaction(userId, request);

        verify(budgetService, never()).recomputeSpent(any(), any(), any());
    }

    @Test
    void createTransaction_notesIsNull_savedWithNullNotes() {
        ObjectId userId = new ObjectId();
        stubSave();

        CreateTransactionRequest request = new CreateTransactionRequest(
                "Amazon", new BigDecimal("29.99"), TransactionType.EXPENSE,
                "Shopping", LocalDate.of(2025, 12, 5), null
        );

        TransactionResponse result = transactionService.createTransaction(userId, request);

        assertNull(result.notes());
    }

    // ── updateTransaction recomputation scenarios ────────────────────────────

    @Test
    void updateTransaction_expenseToExpense_sameKey_recomputesOnce() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.EXPENSE, "Groceries",
                LocalDate.of(2025, 12, 10), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        // Same category, same period, only amount changes
        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Whole Foods", new BigDecimal("99.00"), TransactionType.EXPENSE,
                "Groceries", LocalDate.of(2025, 12, 15), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        // Both old and new key are ("Groceries","2025-12") — only one recomputeSpent call
        verify(budgetService, times(1)).recomputeSpent(userId, "Groceries", "2025-12");
    }

    @Test
    void updateTransaction_expenseToExpense_categoryChanged_recomputesBothKeys() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.EXPENSE, "Groceries",
                LocalDate.of(2025, 12, 10), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Restaurant", new BigDecimal("40.00"), TransactionType.EXPENSE,
                "Dining", LocalDate.of(2025, 12, 10), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        verify(budgetService).recomputeSpent(userId, "Groceries", "2025-12");
        verify(budgetService).recomputeSpent(userId, "Dining", "2025-12");
    }

    @Test
    void updateTransaction_expenseToExpense_periodChanged_recomputesBothKeys() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.EXPENSE, "Groceries",
                LocalDate.of(2025, 12, 10), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        // Move date to November — different period
        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Whole Foods", new BigDecimal("75.00"), TransactionType.EXPENSE,
                "Groceries", LocalDate.of(2025, 11, 20), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        verify(budgetService).recomputeSpent(userId, "Groceries", "2025-12");
        verify(budgetService).recomputeSpent(userId, "Groceries", "2025-11");
    }

    @Test
    void updateTransaction_expenseToExpense_bothChanged_recomputesBothKeys() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.EXPENSE, "Groceries",
                LocalDate.of(2025, 12, 10), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Gym", new BigDecimal("60.00"), TransactionType.EXPENSE,
                "Health", LocalDate.of(2025, 11, 5), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        verify(budgetService).recomputeSpent(userId, "Groceries", "2025-12");
        verify(budgetService).recomputeSpent(userId, "Health", "2025-11");
    }

    @Test
    void updateTransaction_expenseToIncome_recomputesOldKeyOnly() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.EXPENSE, "Groceries",
                LocalDate.of(2025, 12, 10), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Employer", new BigDecimal("3000.00"), TransactionType.INCOME,
                "Salary", LocalDate.of(2025, 12, 1), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        verify(budgetService, times(1)).recomputeSpent(userId, "Groceries", "2025-12");
        verify(budgetService, never()).recomputeSpent(userId, "Salary", "2025-12");
    }

    @Test
    void updateTransaction_incomeToExpense_recomputesNewKeyOnly() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.INCOME, "Salary",
                LocalDate.of(2025, 12, 1), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Whole Foods", new BigDecimal("75.00"), TransactionType.EXPENSE,
                "Groceries", LocalDate.of(2025, 12, 10), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        verify(budgetService, never()).recomputeSpent(userId, "Salary", "2025-12");
        verify(budgetService, times(1)).recomputeSpent(userId, "Groceries", "2025-12");
    }

    @Test
    void updateTransaction_incomeToIncome_doesNotRecompute() {
        ObjectId userId = new ObjectId();
        TransactionDocument existing = buildDoc(userId, TransactionType.INCOME, "Salary",
                LocalDate.of(2025, 12, 1), null);
        when(transactionRepository.findByIdAndUserId(existing.getId(), userId))
                .thenReturn(Optional.of(existing));
        stubSave();

        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Freelance", new BigDecimal("500.00"), TransactionType.INCOME,
                "Income", LocalDate.of(2025, 12, 15), null
        );

        transactionService.updateTransaction(userId, existing.getId().toHexString(), request);

        verify(budgetService, never()).recomputeSpent(any(), any(), any());
    }

    @Test
    void updateTransaction_whenNotFound_throwsResourceNotFoundException() {
        ObjectId userId = new ObjectId();
        ObjectId txId = new ObjectId();
        when(transactionRepository.findByIdAndUserId(txId, userId)).thenReturn(Optional.empty());

        UpdateTransactionRequest request = new UpdateTransactionRequest(
                "Merchant", new BigDecimal("10.00"), TransactionType.EXPENSE,
                "Food", LocalDate.of(2025, 12, 1), null
        );

        assertThrows(ResourceNotFoundException.class,
                () -> transactionService.updateTransaction(userId, txId.toHexString(), request));
    }

    // ── deleteTransaction ────────────────────────────────────────────────────

    @Test
    void deleteTransaction_expense_recomputesBudgetForCategoryAndPeriod() {
        ObjectId userId = new ObjectId();
        TransactionDocument doc = buildDoc(userId, TransactionType.EXPENSE, "Dining",
                LocalDate.of(2025, 12, 5), null);
        when(transactionRepository.findByIdAndUserId(doc.getId(), userId))
                .thenReturn(Optional.of(doc));
        when(transactionRepository.deleteByIdAndUserId(doc.getId(), userId)).thenReturn(1L);

        transactionService.deleteTransaction(userId, doc.getId().toHexString());

        verify(budgetService).recomputeSpent(userId, "Dining", "2025-12");
    }

    @Test
    void deleteTransaction_income_doesNotRecompute() {
        ObjectId userId = new ObjectId();
        TransactionDocument doc = buildDoc(userId, TransactionType.INCOME, "Salary",
                LocalDate.of(2025, 12, 1), null);
        when(transactionRepository.findByIdAndUserId(doc.getId(), userId))
                .thenReturn(Optional.of(doc));
        when(transactionRepository.deleteByIdAndUserId(doc.getId(), userId)).thenReturn(1L);

        transactionService.deleteTransaction(userId, doc.getId().toHexString());

        verify(budgetService, never()).recomputeSpent(any(), any(), any());
    }

    @Test
    void deleteTransaction_whenNotFound_throwsResourceNotFoundException() {
        ObjectId userId = new ObjectId();
        ObjectId txId = new ObjectId();
        when(transactionRepository.findByIdAndUserId(txId, userId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> transactionService.deleteTransaction(userId, txId.toHexString()));

        verify(transactionRepository, never()).deleteByIdAndUserId(any(), any());
        verify(budgetService, never()).recomputeSpent(any(), any(), any());
    }
}
