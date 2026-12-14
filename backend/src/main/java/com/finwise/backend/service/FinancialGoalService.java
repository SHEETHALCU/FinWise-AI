package com.finwise.backend.service;

import com.finwise.backend.dto.FinancialGoalDtos.CreateGoalRequest;
import com.finwise.backend.dto.FinancialGoalDtos.GoalResponse;
import com.finwise.backend.dto.FinancialGoalDtos.UpdateGoalRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.FinancialGoalDocument;
import com.finwise.backend.repository.FinancialGoalRepository;
import com.finwise.backend.util.DomainUtils;
import java.math.BigDecimal;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.stereotype.Service;

/**
 * Manages user financial savings goals.
 */
@Service
public class FinancialGoalService {

    private final FinancialGoalRepository goalRepository;

    public FinancialGoalService(FinancialGoalRepository goalRepository) {
        this.goalRepository = goalRepository;
    }

    public List<GoalResponse> listGoals(ObjectId userId) {
        return goalRepository.findByUserId(userId)
                .stream()
                .map(GoalResponse::from)
                .toList();
    }

    public GoalResponse getGoal(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "goal");
        FinancialGoalDocument doc = goalRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Financial goal not found"));
        return GoalResponse.from(doc);
    }

    public GoalResponse createGoal(ObjectId userId, CreateGoalRequest request) {
        FinancialGoalDocument doc = new FinancialGoalDocument();
        doc.setUserId(userId);
        applyRequest(doc, request.name(), request.targetAmount(), request.currentAmount(),
                request.monthlyContribution(), request.targetDate());
        return GoalResponse.from(goalRepository.save(doc));
    }

    public GoalResponse updateGoal(ObjectId userId, String rawId, UpdateGoalRequest request) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "goal");
        FinancialGoalDocument doc = goalRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Financial goal not found"));
        applyRequest(doc, request.name(), request.targetAmount(), request.currentAmount(),
                request.monthlyContribution(), request.targetDate());
        return GoalResponse.from(goalRepository.save(doc));
    }

    public void deleteGoal(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "goal");
        long deleted = goalRepository.deleteByIdAndUserId(id, userId);
        if (deleted == 0) {
            throw new ResourceNotFoundException("Financial goal not found");
        }
    }

    private void applyRequest(
            FinancialGoalDocument doc,
            String name,
            BigDecimal targetAmount,
            BigDecimal currentAmount,
            BigDecimal monthlyContribution,
            java.time.LocalDate targetDate
    ) {
        doc.setTitle(name.trim());                                          // name → title
        doc.setTargetAmount(DomainUtils.scaleMoney(targetAmount));
        doc.setCurrentAmount(
                currentAmount != null ? DomainUtils.scaleMoney(currentAmount) : BigDecimal.ZERO
        );
        doc.setMonthlyContribution(
                monthlyContribution != null
                        ? DomainUtils.scaleMoney(monthlyContribution)
                        : BigDecimal.ZERO
        );
        doc.setDeadline(targetDate);                                        // targetDate → deadline
    }
}
