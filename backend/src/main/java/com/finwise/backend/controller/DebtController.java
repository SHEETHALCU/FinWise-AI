package com.finwise.backend.controller;

import com.finwise.backend.dto.DebtDtos.CreateDebtRequest;
import com.finwise.backend.dto.DebtDtos.DebtResponse;
import com.finwise.backend.dto.DebtDtos.UpdateDebtRequest;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.DebtService;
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
 * REST endpoints for user debt account CRUD.
 * All endpoints require a valid Bearer JWT; userId is always taken from the token.
 */
@RestController
@RequestMapping("/api/v1/debts")
public class DebtController {

    private final DebtService debtService;

    public DebtController(DebtService debtService) {
        this.debtService = debtService;
    }

    @GetMapping
    public ResponseEntity<List<DebtResponse>> listDebts() {
        return ResponseEntity.ok(debtService.listDebts(SecurityUtils.getAuthenticatedUserId()));
    }

    @PostMapping
    public ResponseEntity<DebtResponse> createDebt(@Valid @RequestBody CreateDebtRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                debtService.createDebt(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<DebtResponse> getDebt(@PathVariable String id) {
        return ResponseEntity.ok(debtService.getDebt(SecurityUtils.getAuthenticatedUserId(), id));
    }

    @PutMapping("/{id}")
    public ResponseEntity<DebtResponse> updateDebt(
            @PathVariable String id,
            @Valid @RequestBody UpdateDebtRequest request
    ) {
        return ResponseEntity.ok(
                debtService.updateDebt(SecurityUtils.getAuthenticatedUserId(), id, request)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteDebt(@PathVariable String id) {
        debtService.deleteDebt(SecurityUtils.getAuthenticatedUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
