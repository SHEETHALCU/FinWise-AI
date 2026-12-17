package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.DebtDtos.CreateDebtRequest;
import com.finwise.backend.dto.DebtDtos.DebtResponse;
import com.finwise.backend.dto.DebtDtos.UpdateDebtRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.DebtDocument;
import com.finwise.backend.repository.DebtRepository;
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

@ExtendWith(MockitoExtension.class)
class DebtServiceTest {

    @Mock private DebtRepository debtRepository;
    private DebtService debtService;

    @BeforeEach
    void setUp() {
        debtService = new DebtService(debtRepository);
    }

    private DebtDocument buildDoc(ObjectId userId) {
        DebtDocument doc = new DebtDocument();
        doc.setId(new ObjectId());
        doc.setUserId(userId);
        doc.setName("Student Loan");
        doc.setLender("Bank");
        doc.setPrincipal(new BigDecimal("20000.00"));
        doc.setBalance(new BigDecimal("15000.00"));
        doc.setInterestRate(new BigDecimal("5.00"));
        doc.setMinimumPayment(new BigDecimal("250.00"));
        doc.setDueDate(LocalDate.of(2025, 12, 31));
        doc.setCreatedAt(Instant.now());
        doc.setUpdatedAt(Instant.now());
        return doc;
    }

    @Test
    void listDebts_returnsMappedList() {
        ObjectId userId = new ObjectId();
        when(debtRepository.findByUserId(userId)).thenReturn(List.of(buildDoc(userId)));

        List<DebtResponse> result = debtService.listDebts(userId);

        assertEquals(1, result.size());
        // principal → originalAmount
        assertEquals(new BigDecimal("20000.00"), result.get(0).originalAmount());
        // interestRate → apr
        assertEquals(new BigDecimal("5.00"), result.get(0).apr());
    }

    @Test
    void getDebt_whenFound_returnsMapped() {
        ObjectId userId = new ObjectId();
        DebtDocument doc = buildDoc(userId);
        when(debtRepository.findByIdAndUserId(doc.getId(), userId)).thenReturn(Optional.of(doc));

        DebtResponse result = debtService.getDebt(userId, doc.getId().toHexString());

        assertEquals("Student Loan", result.name());
        assertEquals("Bank", result.lender());
    }

    @Test
    void getDebt_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId debtId = new ObjectId();
        when(debtRepository.findByIdAndUserId(debtId, userId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> debtService.getDebt(userId, debtId.toHexString()));
    }

    @Test
    void createDebt_savesAndReturnsWithMappedFields() {
        ObjectId userId = new ObjectId();
        when(debtRepository.save(any())).thenAnswer(inv -> {
            DebtDocument d = inv.getArgument(0);
            d.setId(new ObjectId());
            return d;
        });

        CreateDebtRequest request = new CreateDebtRequest(
                "Car Loan", "Credit Union",
                new BigDecimal("12000.00"),  // originalAmount → principal
                new BigDecimal("9000.00"),
                new BigDecimal("6.50"),       // apr → interestRate
                new BigDecimal("200.00"),
                LocalDate.of(2025, 12, 15)
        );

        DebtResponse result = debtService.createDebt(userId, request);

        assertNotNull(result.id());
        assertEquals("Car Loan", result.name());
        assertEquals(new BigDecimal("12000.00"), result.originalAmount());
        assertEquals(new BigDecimal("6.50"), result.apr());
    }

    @Test
    void updateDebt_whenFound_updatesAndReturns() {
        ObjectId userId = new ObjectId();
        DebtDocument doc = buildDoc(userId);
        when(debtRepository.findByIdAndUserId(doc.getId(), userId)).thenReturn(Optional.of(doc));
        when(debtRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UpdateDebtRequest request = new UpdateDebtRequest(
                "Student Loan", "New Bank",
                new BigDecimal("20000.00"), new BigDecimal("14000.00"),
                new BigDecimal("4.75"), new BigDecimal("260.00"),
                LocalDate.of(2026, 1, 15)
        );

        DebtResponse result = debtService.updateDebt(userId, doc.getId().toHexString(), request);

        assertEquals("New Bank", result.lender());
        assertEquals(new BigDecimal("14000.00"), result.balance());
    }

    @Test
    void deleteDebt_whenFound_deletes() {
        ObjectId userId = new ObjectId();
        ObjectId debtId = new ObjectId();
        when(debtRepository.deleteByIdAndUserId(debtId, userId)).thenReturn(1L);

        debtService.deleteDebt(userId, debtId.toHexString());

        verify(debtRepository).deleteByIdAndUserId(debtId, userId);
    }

    @Test
    void deleteDebt_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId debtId = new ObjectId();
        when(debtRepository.deleteByIdAndUserId(debtId, userId)).thenReturn(0L);

        assertThrows(ResourceNotFoundException.class,
                () -> debtService.deleteDebt(userId, debtId.toHexString()));
    }
}
