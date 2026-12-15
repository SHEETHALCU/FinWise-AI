package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.SubscriptionDtos.CreateSubscriptionRequest;
import com.finwise.backend.dto.SubscriptionDtos.SubscriptionResponse;
import com.finwise.backend.exception.ConflictException;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.BillingCycle;
import com.finwise.backend.model.SubscriptionDocument;
import com.finwise.backend.model.SubscriptionStatus;
import com.finwise.backend.repository.SubscriptionRepository;
import com.finwise.backend.repository.TransactionRepository;
import com.finwise.backend.repository.UserRepository;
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
class SubscriptionServiceTest {

    @Mock private SubscriptionRepository subscriptionRepository;
    @Mock private TransactionRepository transactionRepository;
    @Mock private UserRepository userRepository;
    @Mock private AiEngineClient aiEngineClient;

    private SubscriptionService subscriptionService;

    @BeforeEach
    void setUp() {
        subscriptionService = new SubscriptionService(
                subscriptionRepository, transactionRepository, userRepository, aiEngineClient
        );
    }

    private SubscriptionDocument buildDoc(ObjectId userId, String name) {
        SubscriptionDocument doc = new SubscriptionDocument();
        doc.setId(new ObjectId());
        doc.setUserId(userId);
        doc.setName(name);
        doc.setCategory("Productivity");
        doc.setAmount(new BigDecimal("9.99"));
        doc.setBillingCycle(BillingCycle.MONTHLY);
        doc.setStatus(SubscriptionStatus.ACTIVE);
        doc.setNextRenewalDate(LocalDate.of(2025, 12, 31));
        doc.setCreatedAt(Instant.now());
        doc.setUpdatedAt(Instant.now());
        return doc;
    }

    @Test
    void listSubscriptions_returnsMappedList() {
        ObjectId userId = new ObjectId();
        SubscriptionDocument doc = buildDoc(userId, "Netflix");
        when(subscriptionRepository.findByUserIdOrderByNextRenewalDateAsc(userId))
                .thenReturn(List.of(doc));

        List<SubscriptionResponse> result = subscriptionService.listSubscriptions(userId);

        assertEquals(1, result.size());
        assertEquals("Netflix", result.get(0).name());
    }

    @Test
    void getSubscription_whenFound_returnsMapped() {
        ObjectId userId = new ObjectId();
        SubscriptionDocument doc = buildDoc(userId, "Spotify");
        when(subscriptionRepository.findByIdAndUserId(doc.getId(), userId))
                .thenReturn(Optional.of(doc));

        SubscriptionResponse result = subscriptionService.getSubscription(
                userId, doc.getId().toHexString()
        );

        assertEquals("Spotify", result.name());
        assertNotNull(result.id());
    }

    @Test
    void getSubscription_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId subId = new ObjectId();
        when(subscriptionRepository.findByIdAndUserId(subId, userId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> subscriptionService.getSubscription(userId, subId.toHexString()));
    }

    @Test
    void createSubscription_whenNameUnique_savesAndReturns() {
        ObjectId userId = new ObjectId();
        when(subscriptionRepository.findByUserIdAndNameIgnoreCase(userId, "Adobe"))
                .thenReturn(Optional.empty());
        when(subscriptionRepository.save(any())).thenAnswer(inv -> {
            SubscriptionDocument d = inv.getArgument(0);
            d.setId(new ObjectId());
            return d;
        });

        CreateSubscriptionRequest request = new CreateSubscriptionRequest(
                "Adobe", "Creative", new BigDecimal("54.99"), BillingCycle.MONTHLY,
                LocalDate.of(2025, 12, 31), null, null, null, null, null, null, null
        );

        SubscriptionResponse result = subscriptionService.createSubscription(userId, request);

        assertNotNull(result.id());
        assertEquals("Adobe", result.name());
        verify(subscriptionRepository).save(any());
    }

    @Test
    void createSubscription_whenNameDuplicate_throwsConflict() {
        ObjectId userId = new ObjectId();
        SubscriptionDocument existing = buildDoc(userId, "Adobe");
        when(subscriptionRepository.findByUserIdAndNameIgnoreCase(userId, "Adobe"))
                .thenReturn(Optional.of(existing));

        CreateSubscriptionRequest request = new CreateSubscriptionRequest(
                "Adobe", "Creative", new BigDecimal("54.99"), BillingCycle.MONTHLY,
                null, null, null, null, null, null, null, null
        );

        assertThrows(ConflictException.class,
                () -> subscriptionService.createSubscription(userId, request));
        verify(subscriptionRepository, never()).save(any());
    }

    @Test
    void deleteSubscription_whenFound_deletes() {
        ObjectId userId = new ObjectId();
        ObjectId subId = new ObjectId();
        when(subscriptionRepository.deleteByIdAndUserId(subId, userId)).thenReturn(1L);

        subscriptionService.deleteSubscription(userId, subId.toHexString());

        verify(subscriptionRepository).deleteByIdAndUserId(subId, userId);
    }

    @Test
    void deleteSubscription_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId subId = new ObjectId();
        when(subscriptionRepository.deleteByIdAndUserId(subId, userId)).thenReturn(0L);

        assertThrows(ResourceNotFoundException.class,
                () -> subscriptionService.deleteSubscription(userId, subId.toHexString()));
    }

    @Test
    void refreshSubscriptions_whenAiReturnsNull_fallsBackToCurrentList() {
        ObjectId userId = new ObjectId();
        SubscriptionDocument doc = buildDoc(userId, "Netflix");
        when(transactionRepository.findByUserIdOrderByDateDesc(userId)).thenReturn(List.of());
        when(userRepository.findById(userId)).thenReturn(Optional.empty());
        when(aiEngineClient.detectSubscriptions(any())).thenReturn(null);
        when(subscriptionRepository.findByUserIdOrderByNextRenewalDateAsc(userId))
                .thenReturn(List.of(doc));

        List<SubscriptionResponse> result = subscriptionService.refreshSubscriptions(userId);

        assertEquals(1, result.size());
        assertEquals("Netflix", result.get(0).name());
    }

    @Test
    void refreshSubscriptions_preservesExistingManualSubscriptionsWhenAiDetectsNone() {
        ObjectId userId = new ObjectId();
        SubscriptionDocument manual = buildDoc(userId, "Spotify");
        when(transactionRepository.findByUserIdOrderByDateDesc(userId)).thenReturn(List.of());
        when(userRepository.findById(userId)).thenReturn(Optional.empty());
        when(aiEngineClient.detectSubscriptions(any())).thenReturn(
                new com.finwise.backend.dto.AiEngineDtos.SubscriptionDetectResponse(
                        List.of(), List.of(), null
                )
        );
        when(subscriptionRepository.findByUserIdOrderByNextRenewalDateAsc(userId))
                .thenReturn(List.of(manual));

        List<SubscriptionResponse> result = subscriptionService.refreshSubscriptions(userId);

        assertEquals(1, result.size());
        assertEquals("Spotify", result.get(0).name());
    }
}
