package com.finwise.backend.controller;

import com.finwise.backend.dto.FinancialGoalDtos.CreateGoalRequest;
import com.finwise.backend.dto.FinancialGoalDtos.GoalResponse;
import com.finwise.backend.dto.FinancialGoalDtos.UpdateGoalRequest;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.FinancialGoalService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for user financial goal CRUD.
 * All endpoints require a valid Bearer JWT; userId is always taken from the token.
 */
@RestController
@RequestMapping("/api/v1/goals")
public class FinancialGoalController {

    private final FinancialGoalService goalService;

    public FinancialGoalController(FinancialGoalService goalService) {
        this.goalService = goalService;
    }

    @GetMapping
    public ResponseEntity<List<GoalResponse>> listGoals() {
        return ResponseEntity.ok(goalService.listGoals(SecurityUtils.getAuthenticatedUserId()));
    }

    @PostMapping
    public ResponseEntity<GoalResponse> createGoal(@Valid @RequestBody CreateGoalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                goalService.createGoal(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<GoalResponse> getGoal(@PathVariable String id) {
        return ResponseEntity.ok(goalService.getGoal(SecurityUtils.getAuthenticatedUserId(), id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<GoalResponse> updateGoal(
            @PathVariable String id,
            @Valid @RequestBody UpdateGoalRequest request
    ) {
        return ResponseEntity.ok(
                goalService.updateGoal(SecurityUtils.getAuthenticatedUserId(), id, request)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteGoal(@PathVariable String id) {
        goalService.deleteGoal(SecurityUtils.getAuthenticatedUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
