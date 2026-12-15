package com.finwise.backend.controller;

import com.finwise.backend.dto.BudgetDtos.BudgetResponse;
import com.finwise.backend.dto.BudgetDtos.CreateBudgetRequest;
import com.finwise.backend.dto.BudgetDtos.UpdateBudgetRequest;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.BudgetService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for user monthly budget CRUD.
 * All endpoints require a valid Bearer JWT; userId is always taken from the token.
 */
@RestController
@RequestMapping("/api/v1/budgets")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    @GetMapping
    public ResponseEntity<List<BudgetResponse>> listBudgets(
            @RequestParam(required = false) String periodKey,
            @RequestParam(required = false) String period
    ) {
        return ResponseEntity.ok(
                budgetService.listBudgets(SecurityUtils.getAuthenticatedUserId(), periodKey, period)
        );
    }

    @PostMapping
    public ResponseEntity<BudgetResponse> createBudget(
            @Valid @RequestBody CreateBudgetRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                budgetService.createBudget(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<BudgetResponse> getBudget(@PathVariable String id) {
        return ResponseEntity.ok(
                budgetService.getBudget(SecurityUtils.getAuthenticatedUserId(), id)
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<BudgetResponse> updateBudget(
            @PathVariable String id,
            @Valid @RequestBody UpdateBudgetRequest request
    ) {
        return ResponseEntity.ok(
                budgetService.updateBudget(SecurityUtils.getAuthenticatedUserId(), id, request)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBudget(@PathVariable String id) {
        budgetService.deleteBudget(SecurityUtils.getAuthenticatedUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
