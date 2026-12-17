package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.FinancialGoalDtos.CreateGoalRequest;
import com.finwise.backend.dto.FinancialGoalDtos.GoalResponse;
import com.finwise.backend.dto.FinancialGoalDtos.UpdateGoalRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.FinancialGoalDocument;
import com.finwise.backend.repository.FinancialGoalRepository;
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
class FinancialGoalServiceTest {

    @Mock private FinancialGoalRepository goalRepository;
    private FinancialGoalService goalService;

    @BeforeEach
    void setUp() {
        goalService = new FinancialGoalService(goalRepository);
    }

    private FinancialGoalDocument buildDoc(ObjectId userId) {
        FinancialGoalDocument doc = new FinancialGoalDocument();
        doc.setId(new ObjectId());
        doc.setUserId(userId);
        doc.setTitle("Emergency Fund");         // title
        doc.setTargetAmount(new BigDecimal("10000.00"));
        doc.setCurrentAmount(new BigDecimal("3000.00"));
        doc.setMonthlyContribution(new BigDecimal("500.00"));
        doc.setDeadline(LocalDate.of(2026, 6, 30)); // deadline
        doc.setCreatedAt(Instant.now());
        doc.setUpdatedAt(Instant.now());
        return doc;
    }

    @Test
    void listGoals_returnsMappedList() {
        ObjectId userId = new ObjectId();
        when(goalRepository.findByUserId(userId)).thenReturn(List.of(buildDoc(userId)));

        List<GoalResponse> result = goalService.listGoals(userId);

        assertEquals(1, result.size());
        // title → name
        assertEquals("Emergency Fund", result.get(0).name());
        // deadline → targetDate
        assertEquals(LocalDate.of(2026, 6, 30), result.get(0).targetDate());
    }

    @Test
    void getGoal_whenFound_returnsMapped() {
        ObjectId userId = new ObjectId();
        FinancialGoalDocument doc = buildDoc(userId);
        when(goalRepository.findByIdAndUserId(doc.getId(), userId)).thenReturn(Optional.of(doc));

        GoalResponse result = goalService.getGoal(userId, doc.getId().toHexString());

        assertEquals("Emergency Fund", result.name());
        assertNotNull(result.id());
    }

    @Test
    void getGoal_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId goalId = new ObjectId();
        when(goalRepository.findByIdAndUserId(goalId, userId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> goalService.getGoal(userId, goalId.toHexString()));
    }

    @Test
    void createGoal_savesAndReturnsMappedFields() {
        ObjectId userId = new ObjectId();
        when(goalRepository.save(any())).thenAnswer(inv -> {
            FinancialGoalDocument d = inv.getArgument(0);
            d.setId(new ObjectId());
            return d;
        });

        CreateGoalRequest request = new CreateGoalRequest(
                "House Down Payment",        // name → stored as title
                new BigDecimal("50000.00"),
                new BigDecimal("5000.00"),
                new BigDecimal("1000.00"),
                LocalDate.of(2027, 12, 31)   // targetDate → stored as deadline
        );

        GoalResponse result = goalService.createGoal(userId, request);

        assertNotNull(result.id());
        assertEquals("House Down Payment", result.name());
        assertEquals(LocalDate.of(2027, 12, 31), result.targetDate());
    }

    @Test
    void updateGoal_whenFound_updatesAndReturns() {
        ObjectId userId = new ObjectId();
        FinancialGoalDocument doc = buildDoc(userId);
        when(goalRepository.findByIdAndUserId(doc.getId(), userId)).thenReturn(Optional.of(doc));
        when(goalRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UpdateGoalRequest request = new UpdateGoalRequest(
                "Emergency Fund Updated",
                new BigDecimal("12000.00"),
                new BigDecimal("4000.00"),
                new BigDecimal("600.00"),
                LocalDate.of(2026, 9, 30)
        );

        GoalResponse result = goalService.updateGoal(userId, doc.getId().toHexString(), request);

        assertEquals("Emergency Fund Updated", result.name());
        assertEquals(new BigDecimal("12000.00"), result.targetAmount());
    }

    @Test
    void deleteGoal_whenFound_deletes() {
        ObjectId userId = new ObjectId();
        ObjectId goalId = new ObjectId();
        when(goalRepository.deleteByIdAndUserId(goalId, userId)).thenReturn(1L);

        goalService.deleteGoal(userId, goalId.toHexString());

        verify(goalRepository).deleteByIdAndUserId(goalId, userId);
    }

    @Test
    void deleteGoal_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId goalId = new ObjectId();
        when(goalRepository.deleteByIdAndUserId(goalId, userId)).thenReturn(0L);

        assertThrows(ResourceNotFoundException.class,
                () -> goalService.deleteGoal(userId, goalId.toHexString()));
    }
}
