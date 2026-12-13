package com.finwise.backend.controller;

import com.finwise.backend.dto.TransactionDtos.CreateTransactionRequest;
import com.finwise.backend.dto.TransactionDtos.TransactionResponse;
import com.finwise.backend.dto.TransactionDtos.UpdateTransactionRequest;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.TransactionService;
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
 * REST endpoints for user transaction CRUD.
 * All endpoints require a valid Bearer JWT; userId is always taken from the token.
 */
@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {

    private final TransactionService transactionService;

    public TransactionController(TransactionService transactionService) {
        this.transactionService = transactionService;
    }

    @GetMapping
    public ResponseEntity<List<TransactionResponse>> listTransactions() {
        return ResponseEntity.ok(
                transactionService.listTransactions(SecurityUtils.getAuthenticatedUserId())
        );
    }

    @PostMapping
    public ResponseEntity<TransactionResponse> createTransaction(
            @Valid @RequestBody CreateTransactionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                transactionService.createTransaction(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<TransactionResponse> getTransaction(@PathVariable String id) {
        return ResponseEntity.ok(
                transactionService.getTransaction(SecurityUtils.getAuthenticatedUserId(), id)
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<TransactionResponse> updateTransaction(
            @PathVariable String id,
            @Valid @RequestBody UpdateTransactionRequest request
    ) {
        return ResponseEntity.ok(
                transactionService.updateTransaction(SecurityUtils.getAuthenticatedUserId(), id, request)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransaction(@PathVariable String id) {
        transactionService.deleteTransaction(SecurityUtils.getAuthenticatedUserId(), id);
        return ResponseEntity.noContent().build();
    }
}
