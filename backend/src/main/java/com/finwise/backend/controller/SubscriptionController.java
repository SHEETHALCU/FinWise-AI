package com.finwise.backend.controller;

import com.finwise.backend.dto.SubscriptionDtos.CreateSubscriptionRequest;
import com.finwise.backend.dto.SubscriptionDtos.SubscriptionResponse;
import com.finwise.backend.dto.SubscriptionDtos.UpdateSubscriptionRequest;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.SubscriptionService;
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
 * REST endpoints for user subscription CRUD and AI-driven refresh.
 * All endpoints require a valid Bearer JWT; userId is always taken from the token.
 */
@RestController
@RequestMapping("/api/v1/subscriptions")
public class SubscriptionController {

    private final SubscriptionService subscriptionService;

    public SubscriptionController(SubscriptionService subscriptionService) {
        this.subscriptionService = subscriptionService;
    }

    @GetMapping
    public ResponseEntity<List<SubscriptionResponse>> listSubscriptions(
            @RequestParam(required = false) String status
    ) {
        if (status != null && !status.isBlank()) {
            return ResponseEntity.ok(
                    subscriptionService.listByStatus(SecurityUtils.getAuthenticatedUserId(), status)
            );
        }
        return ResponseEntity.ok(
                subscriptionService.listSubscriptions(SecurityUtils.getAuthenticatedUserId())
        );
    }

    @PostMapping
    public ResponseEntity<SubscriptionResponse> createSubscription(
            @Valid @RequestBody CreateSubscriptionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                subscriptionService.createSubscription(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<SubscriptionResponse> getSubscription(@PathVariable String id) {
        return ResponseEntity.ok(
                subscriptionService.getSubscription(SecurityUtils.getAuthenticatedUserId(), id)
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<SubscriptionResponse> updateSubscription(
            @PathVariable String id,
            @Valid @RequestBody UpdateSubscriptionRequest request
    ) {
        return ResponseEntity.ok(
                subscriptionService.updateSubscription(SecurityUtils.getAuthenticatedUserId(), id, request)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSubscription(@PathVariable String id) {
        subscriptionService.deleteSubscription(SecurityUtils.getAuthenticatedUserId(), id);
        return ResponseEntity.noContent().build();
    }

    /**
     * Triggers AI subscription analysis.
     * Does NOT affect budget spending (INTEGRATION-CONTRACTS.md §4).
     */
    @PostMapping("/refresh")
    public ResponseEntity<List<SubscriptionResponse>> refreshSubscriptions() {
        return ResponseEntity.ok(
                subscriptionService.refreshSubscriptions(SecurityUtils.getAuthenticatedUserId())
        );
    }
}
