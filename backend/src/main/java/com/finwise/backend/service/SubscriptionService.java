package com.finwise.backend.service;

import com.finwise.backend.dto.AiEngineDtos;
import com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectRequest;
import com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectResponse;
import com.finwise.backend.dto.SubscriptionDtos.CreateSubscriptionRequest;
import com.finwise.backend.dto.SubscriptionDtos.SubscriptionResponse;
import com.finwise.backend.dto.SubscriptionDtos.UpdateSubscriptionRequest;
import com.finwise.backend.exception.ConflictException;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.SubscriptionDocument;
import com.finwise.backend.model.SubscriptionStatus;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.repository.SubscriptionRepository;
import com.finwise.backend.repository.TransactionRepository;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.util.AiMapper;
import com.finwise.backend.util.DomainUtils;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Manages user subscriptions including CRUD and AI-driven refresh.
 *
 * <p>AI refresh contract (INTEGRATION-CONTRACTS.md §4):
 * Subscription refresh must NOT modify {@code budgets.spent}. Only subscription
 * documents are upserted/merged during refresh.
 */
@Service
public class SubscriptionService {

    private static final Logger log = LoggerFactory.getLogger(SubscriptionService.class);

    private final SubscriptionRepository subscriptionRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final AiEngineClient aiEngineClient;

    public SubscriptionService(
            SubscriptionRepository subscriptionRepository,
            TransactionRepository transactionRepository,
            UserRepository userRepository,
            AiEngineClient aiEngineClient
    ) {
        this.subscriptionRepository = subscriptionRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
        this.aiEngineClient = aiEngineClient;
    }

    public List<SubscriptionResponse> listSubscriptions(ObjectId userId) {
        return subscriptionRepository.findByUserIdOrderByNextRenewalDateAsc(userId)
                .stream()
                .map(SubscriptionResponse::from)
                .toList();
    }

    public List<SubscriptionResponse> listByStatus(ObjectId userId, String statusRaw) {
        SubscriptionStatus status = SubscriptionStatus.fromValue(statusRaw);
        return subscriptionRepository.findByUserIdAndStatus(userId, status)
                .stream()
                .map(SubscriptionResponse::from)
                .toList();
    }

    public SubscriptionResponse getSubscription(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "subscription");
        SubscriptionDocument doc = subscriptionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));
        return SubscriptionResponse.from(doc);
    }

    public SubscriptionResponse createSubscription(
            ObjectId userId, CreateSubscriptionRequest request
    ) {
        // Prevent duplicate name per user
        subscriptionRepository.findByUserIdAndNameIgnoreCase(userId, request.name().trim())
                .ifPresent(existing -> {
                    throw new ConflictException(
                            "Subscription '" + request.name().trim() + "' already exists"
                    );
                });

        SubscriptionDocument doc = buildDocument(userId, request.name(), request.category(),
                request.amount(), request.billingCycle(), request.nextRenewalDate(),
                request.lastChargedDate(), request.status(), request.duplicateOf(),
                request.duplicateOfId(), request.confidence(), request.lastUsedDaysAgo(),
                request.aiInsight());

        return SubscriptionResponse.from(subscriptionRepository.save(doc));
    }

    public SubscriptionResponse updateSubscription(
            ObjectId userId, String rawId, UpdateSubscriptionRequest request
    ) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "subscription");
        SubscriptionDocument doc = subscriptionRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));

        // Conflict check: another subscription with the same name (not this one)
        subscriptionRepository.findByUserIdAndNameIgnoreCase(userId, request.name().trim())
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new ConflictException(
                            "Subscription '" + request.name().trim() + "' already exists"
                    );
                });

        doc.setName(request.name().trim());
        doc.setCategory(request.category() != null ? request.category().trim() : null);
        doc.setAmount(DomainUtils.scaleMoney(request.amount()));
        doc.setBillingCycle(request.billingCycle());
        doc.setNextRenewalDate(request.nextRenewalDate());
        doc.setLastChargedDate(request.lastChargedDate());
        if (request.status() != null) {
            doc.setStatus(request.status());
        }
        doc.setDuplicateOf(request.duplicateOf());
        doc.setDuplicateOfId(parseOptionalObjectId(request.duplicateOfId()));
        doc.setConfidence(request.confidence());
        doc.setLastUsedDaysAgo(request.lastUsedDaysAgo());
        doc.setAiInsight(request.aiInsight());

        return SubscriptionResponse.from(subscriptionRepository.save(doc));
    }

    public void deleteSubscription(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "subscription");
        long deleted = subscriptionRepository.deleteByIdAndUserId(id, userId);
        if (deleted == 0) {
            throw new ResourceNotFoundException("Subscription not found");
        }
    }

    /**
     * Triggers AI subscription analysis and upserts detected subscriptions.
     * Does NOT modify budget spending (contract §4).
     *
     * @return list of subscriptions after refresh; falls back to current list when AI is unavailable.
     */
    public List<SubscriptionResponse> refreshSubscriptions(ObjectId userId) {
        List<TransactionDocument> transactions =
                transactionRepository.findByUserIdOrderByDateDesc(userId);

        String currency = userRepository.findById(userId)
                .map(u -> u.getPreferences() != null ? u.getPreferences().getCurrency() : "USD")
                .orElse("USD");

        List<AiEngineDtos.AiTransaction> aiTxs =
                AiMapper.toAiTransactions(transactions, currency);

        SubscriptionDetectRequest request = new SubscriptionDetectRequest(
                userId.toHexString(), aiTxs
        );

        SubscriptionDetectResponse response = aiEngineClient.detectSubscriptions(request);

        if (response == null || response.subscriptions() == null) {
            log.warn("AI subscription detect returned null for userId={}; skipping upsert", userId);
            return listSubscriptions(userId);
        }

        // Collect duplicate group merchant sets for status assignment
        List<List<String>> duplicateGroupMerchants = response.duplicateGroups() != null
                ? response.duplicateGroups().stream()
                        .map(AiEngineDtos.DuplicateSubscriptionGroup::merchants)
                        .toList()
                : List.of();

        List<SubscriptionResponse> results = new ArrayList<>();

        for (AiEngineDtos.DetectedSubscription detected : response.subscriptions()) {
            SubscriptionStatus status = resolveStatus(
                    detected.forgottenRisk(), detected.canonicalMerchant(), duplicateGroupMerchants
            );

            String duplicateOf = null;
            if (status == SubscriptionStatus.DUPLICATE) {
                duplicateOf = findDuplicatePeer(
                        detected.canonicalMerchant(), duplicateGroupMerchants
                );
            }

            String insight = buildInsight(detected, response.summary());

            Optional<SubscriptionDocument> existing =
                    subscriptionRepository.findByUserIdAndNameIgnoreCase(
                            userId, detected.canonicalMerchant()
                    );

            SubscriptionDocument doc;
            if (existing.isPresent()) {
                doc = existing.get();
            } else {
                doc = new SubscriptionDocument();
                doc.setUserId(userId);
            }

            doc.setName(detected.canonicalMerchant());
            doc.setCategory(detected.serviceCategory());
            doc.setAmount(DomainUtils.scaleMoney(
                    java.math.BigDecimal.valueOf(detected.averageAmount())
            ));
            doc.setBillingCycle(
                    com.finwise.backend.model.BillingCycle.fromValue(detected.cadence())
            );
            doc.setNextRenewalDate(detected.nextRenewalDate());
            doc.setLastChargedDate(detected.lastChargedDate());
            doc.setStatus(status);
            doc.setDuplicateOf(duplicateOf);
            doc.setConfidence((double) detected.confidence());
            doc.setAiInsight(insight);

            results.add(SubscriptionResponse.from(subscriptionRepository.save(doc)));
        }

        // Return full user list so manually added subscriptions are preserved alongside AI detections
        return listSubscriptions(userId);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private SubscriptionDocument buildDocument(
            ObjectId userId, String name, String category,
            java.math.BigDecimal amount, com.finwise.backend.model.BillingCycle billingCycle,
            LocalDate nextRenewal, LocalDate lastCharged,
            SubscriptionStatus status, String duplicateOf, String duplicateOfId,
            Double confidence, Integer lastUsedDaysAgo, String aiInsight
    ) {
        SubscriptionDocument doc = new SubscriptionDocument();
        doc.setUserId(userId);
        doc.setName(name.trim());
        doc.setCategory(category != null ? category.trim() : null);
        doc.setAmount(DomainUtils.scaleMoney(amount));
        doc.setBillingCycle(billingCycle);
        doc.setNextRenewalDate(nextRenewal);
        doc.setLastChargedDate(lastCharged);
        doc.setStatus(status != null ? status : SubscriptionStatus.ACTIVE);
        doc.setDuplicateOf(duplicateOf);
        doc.setDuplicateOfId(parseOptionalObjectId(duplicateOfId));
        doc.setConfidence(confidence);
        doc.setLastUsedDaysAgo(lastUsedDaysAgo);
        doc.setAiInsight(aiInsight);
        return doc;
    }

    private SubscriptionStatus resolveStatus(
            String forgottenRisk,
            String merchantName,
            List<List<String>> duplicateGroupMerchants
    ) {
        for (List<String> group : duplicateGroupMerchants) {
            if (group.stream().anyMatch(m -> m.equalsIgnoreCase(merchantName))) {
                return SubscriptionStatus.DUPLICATE;
            }
        }
        if ("medium".equalsIgnoreCase(forgottenRisk) || "high".equalsIgnoreCase(forgottenRisk)) {
            return SubscriptionStatus.UNUSED;
        }
        return SubscriptionStatus.ACTIVE;
    }

    private String findDuplicatePeer(
            String merchantName,
            List<List<String>> duplicateGroupMerchants
    ) {
        for (List<String> group : duplicateGroupMerchants) {
            if (group.stream().anyMatch(m -> m.equalsIgnoreCase(merchantName))) {
                return group.stream()
                        .filter(m -> !m.equalsIgnoreCase(merchantName))
                        .findFirst()
                        .orElse(null);
            }
        }
        return null;
    }

    private String buildInsight(
            AiEngineDtos.DetectedSubscription detected,
            AiEngineDtos.SubscriptionSummary summary
    ) {
        if (detected == null) {
            return null;
        }
        StringBuilder sb = new StringBuilder();
        sb.append(String.format("Detected %d occurrence(s); estimated annual cost $%.2f.",
                detected.occurrences(), detected.annualizedCost()));
        if (!"low".equalsIgnoreCase(detected.forgottenRisk())) {
            sb.append(String.format(" Forgotten risk: %s.", detected.forgottenRisk()));
        }
        return sb.toString();
    }

    private static ObjectId parseOptionalObjectId(String hexId) {
        if (hexId == null || hexId.isBlank()) {
            return null;
        }
        if (!ObjectId.isValid(hexId.trim())) {
            return null;
        }
        return new ObjectId(hexId.trim());
    }
}
