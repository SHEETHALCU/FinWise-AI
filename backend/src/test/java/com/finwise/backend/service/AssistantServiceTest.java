package com.finwise.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.finwise.backend.dto.AiEngineDtos.AssistantChatResponse;
import com.finwise.backend.dto.AssistantDtos.CreateSessionRequest;
import com.finwise.backend.dto.AssistantDtos.MessageResponse;
import com.finwise.backend.dto.AssistantDtos.SendMessageRequest;
import com.finwise.backend.dto.AssistantDtos.SendMessageResponse;
import com.finwise.backend.dto.AssistantDtos.SessionResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.AssistantMessageDocument;
import com.finwise.backend.model.AssistantSessionDocument;
import com.finwise.backend.model.BillingCycle;
import com.finwise.backend.model.BudgetDocument;
import com.finwise.backend.model.MessageRole;
import com.finwise.backend.model.SubscriptionDocument;
import com.finwise.backend.model.SubscriptionStatus;
import com.finwise.backend.repository.AssistantMessageRepository;
import com.finwise.backend.repository.AssistantSessionRepository;
import com.finwise.backend.repository.BudgetRepository;
import com.finwise.backend.repository.DebtRepository;
import com.finwise.backend.repository.FinancialGoalRepository;
import com.finwise.backend.repository.SubscriptionRepository;
import com.finwise.backend.repository.TransactionRepository;
import com.finwise.backend.repository.UserRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AssistantServiceTest {

    @Mock private AssistantSessionRepository sessionRepository;
    @Mock private AssistantMessageRepository messageRepository;
    @Mock private TransactionRepository transactionRepository;
    @Mock private DebtRepository debtRepository;
    @Mock private FinancialGoalRepository goalRepository;
    @Mock private UserRepository userRepository;
    @Mock private AiEngineClient aiEngineClient;

    private AssistantService assistantService;

    @BeforeEach
    void setUp() {
        assistantService = new AssistantService(
                sessionRepository, messageRepository, transactionRepository,
                debtRepository, goalRepository, userRepository, aiEngineClient
        );
    }

    private AssistantSessionDocument buildSession(ObjectId userId, String title) {
        AssistantSessionDocument s = new AssistantSessionDocument();
        s.setId(new ObjectId());
        s.setUserId(userId);
        s.setTitle(title);
        s.setCreatedAt(Instant.now());
        s.setUpdatedAt(Instant.now());
        return s;
    }

    private AssistantMessageDocument buildMessage(ObjectId userId, ObjectId sessionId, MessageRole role, String content) {
        AssistantMessageDocument m = new AssistantMessageDocument();
        m.setId(new ObjectId());
        m.setUserId(userId);
        m.setSessionId(sessionId);
        m.setRole(role);
        m.setContent(content);
        m.setCreatedAt(Instant.now());
        return m;
    }

    // ── Sessions ──────────────────────────────────────────────────────────────

    @Test
    void createSession_withTitle_savesAndReturns() {
        ObjectId userId = new ObjectId();
        when(sessionRepository.save(any())).thenAnswer(inv -> {
            AssistantSessionDocument s = inv.getArgument(0);
            s.setId(new ObjectId());
            return s;
        });

        SessionResponse result = assistantService.createSession(
                userId, new CreateSessionRequest("My Budget Review")
        );

        assertNotNull(result.id());
        assertEquals("My Budget Review", result.title());
    }

    @Test
    void createSession_withNullRequest_usesDefaultTitle() {
        ObjectId userId = new ObjectId();
        when(sessionRepository.save(any())).thenAnswer(inv -> {
            AssistantSessionDocument s = inv.getArgument(0);
            s.setId(new ObjectId());
            return s;
        });

        SessionResponse result = assistantService.createSession(userId, null);

        assertEquals("New chat", result.title());
    }

    @Test
    void listSessions_returnsMappedList() {
        ObjectId userId = new ObjectId();
        AssistantSessionDocument session = buildSession(userId, "Chat 1");
        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId))
                .thenReturn(List.of(session));

        List<SessionResponse> result = assistantService.listSessions(userId);

        assertEquals(1, result.size());
        assertEquals("Chat 1", result.get(0).title());
    }

    @Test
    void deleteSession_whenFound_deletesMessagesAndSession() {
        ObjectId userId = new ObjectId();
        AssistantSessionDocument session = buildSession(userId, "Chat");
        when(sessionRepository.findByIdAndUserId(session.getId(), userId))
                .thenReturn(Optional.of(session));
        when(messageRepository.deleteByUserIdAndSessionId(userId, session.getId()))
                .thenReturn(2L);
        when(sessionRepository.deleteByIdAndUserId(session.getId(), userId))
                .thenReturn(1L);

        assistantService.deleteSession(userId, session.getId().toHexString());

        verify(messageRepository).deleteByUserIdAndSessionId(userId, session.getId());
        verify(sessionRepository).deleteByIdAndUserId(session.getId(), userId);
    }

    @Test
    void deleteSession_whenNotFound_throws404() {
        ObjectId userId = new ObjectId();
        ObjectId sessionId = new ObjectId();
        when(sessionRepository.findByIdAndUserId(sessionId, userId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> assistantService.deleteSession(userId, sessionId.toHexString()));
        verify(messageRepository, never()).deleteByUserIdAndSessionId(any(), any());
    }

    // ── Messages ──────────────────────────────────────────────────────────────

    @Test
    void getMessages_withDefaultAlias_usesLatestSession() {
        ObjectId userId = new ObjectId();
        AssistantSessionDocument session = buildSession(userId, "Latest");
        AssistantMessageDocument msg = buildMessage(userId, session.getId(), MessageRole.USER, "Hi");
        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId))
                .thenReturn(List.of(session));
        when(messageRepository.findByUserIdAndSessionIdOrderByCreatedAtAsc(userId, session.getId()))
                .thenReturn(List.of(msg));

        List<MessageResponse> result = assistantService.getMessages(userId, "default");

        assertEquals(1, result.size());
        assertEquals("Hi", result.get(0).content());
    }

    @Test
    void getMessages_withNoSessions_throws404ForDefaultAlias() {
        ObjectId userId = new ObjectId();
        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)).thenReturn(List.of());

        assertThrows(ResourceNotFoundException.class,
                () -> assistantService.getMessages(userId, "default"));
    }

    @Test
    void sendMessage_withNoSessionId_createsNewSessionAndPersistsBothMessages() {
        ObjectId userId = new ObjectId();
        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)).thenReturn(List.of());
        AssistantSessionDocument newSession = buildSession(userId, "New chat");
        when(sessionRepository.save(any(AssistantSessionDocument.class))).thenAnswer(inv -> {
            AssistantSessionDocument s = inv.getArgument(0);
            if (s.getId() == null) s.setId(new ObjectId());
            return s;
        });

        when(transactionRepository.findByUserIdOrderByDateDesc(userId)).thenReturn(List.of());
        when(debtRepository.findByUserId(userId)).thenReturn(List.of());
        when(goalRepository.findByUserId(userId)).thenReturn(List.of());
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        AssistantChatResponse aiResp = new AssistantChatResponse("AI answer", true, "Disclaimer");
        when(aiEngineClient.chat(any())).thenReturn(aiResp);

        when(messageRepository.save(any(AssistantMessageDocument.class))).thenAnswer(inv -> {
            AssistantMessageDocument m = inv.getArgument(0);
            m.setId(new ObjectId());
            return m;
        });

        SendMessageResponse result = assistantService.sendMessage(
                userId, new SendMessageRequest("How much did I spend?", null)
        );

        assertNotNull(result.userMessage());
        assertNotNull(result.assistantMessage());
        assertEquals(MessageRole.USER, result.userMessage().role());
        assertEquals(MessageRole.ASSISTANT, result.assistantMessage().role());
        assertEquals("AI answer", result.assistantMessage().content());
    }

    @Test
    void sendMessage_whenAiEngineUnavailable_returnsFallbackAnswer() {
        ObjectId userId = new ObjectId();
        AssistantSessionDocument session = buildSession(userId, "Chat");
        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId))
                .thenReturn(List.of(session));
        when(sessionRepository.findByIdAndUserId(any(), any()))
                .thenReturn(Optional.of(session));
        when(sessionRepository.save(any())).thenReturn(session);

        when(transactionRepository.findByUserIdOrderByDateDesc(userId)).thenReturn(List.of());
        when(debtRepository.findByUserId(userId)).thenReturn(List.of());
        when(goalRepository.findByUserId(userId)).thenReturn(List.of());
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        when(aiEngineClient.chat(any())).thenReturn(null); // AI unavailable

        when(messageRepository.save(any())).thenAnswer(inv -> {
            AssistantMessageDocument m = inv.getArgument(0);
            m.setId(new ObjectId());
            return m;
        });

        SendMessageResponse result = assistantService.sendMessage(
                userId, new SendMessageRequest("Question", null)
        );

        // Fallback message persisted instead of crashing
        assertNotNull(result.assistantMessage().content());
    }

    @Test
    @SuppressWarnings("unchecked")
    void sendMessage_includesUserBudgetsAndSubscriptionsInAiContext() {
        ObjectId userId = new ObjectId();
        BudgetRepository budgetRepo = org.mockito.Mockito.mock(BudgetRepository.class);
        SubscriptionRepository subRepo = org.mockito.Mockito.mock(SubscriptionRepository.class);
        AssistantService fullService = new AssistantService(
                sessionRepository, messageRepository, transactionRepository,
                debtRepository, goalRepository, userRepository, aiEngineClient,
                budgetRepo, subRepo
        );

        BudgetDocument budget = new BudgetDocument();
        budget.setCategory("Grocery");
        budget.setLimitAmount(new BigDecimal("5000.00"));
        budget.setSpent(new BigDecimal("1500.00"));
        budget.setPeriodKey("2026-12");
        budget.setPeriod("December 2026");

        SubscriptionDocument sub = new SubscriptionDocument();
        sub.setName("Netflix");
        sub.setCategory("Entertainment");
        sub.setAmount(new BigDecimal("499.00"));
        sub.setBillingCycle(BillingCycle.MONTHLY);
        sub.setStatus(SubscriptionStatus.ACTIVE);

        when(sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)).thenReturn(List.of());
        when(sessionRepository.save(any())).thenAnswer(inv -> {
            AssistantSessionDocument s = inv.getArgument(0);
            if (s.getId() == null) s.setId(new ObjectId());
            return s;
        });
        when(transactionRepository.findByUserIdOrderByDateDesc(userId)).thenReturn(List.of());
        when(debtRepository.findByUserId(userId)).thenReturn(List.of());
        when(goalRepository.findByUserId(userId)).thenReturn(List.of());
        when(budgetRepo.findByUserId(userId)).thenReturn(List.of(budget));
        when(subRepo.findByUserIdOrderByNextRenewalDateAsc(userId)).thenReturn(List.of(sub));
        when(userRepository.findById(userId)).thenReturn(Optional.empty());
        when(messageRepository.save(any())).thenAnswer(inv -> {
            AssistantMessageDocument m = inv.getArgument(0);
            m.setId(new ObjectId());
            return m;
        });
        when(aiEngineClient.chat(any())).thenReturn(new AssistantChatResponse("Grounded", false, "Disclaimer"));

        fullService.sendMessage(userId, new SendMessageRequest("How much is left in Grocery?", null));

        ArgumentCaptor<com.finwise.backend.dto.AiEngineDtos.AssistantChatRequest> captor =
                ArgumentCaptor.forClass(com.finwise.backend.dto.AiEngineDtos.AssistantChatRequest.class);
        verify(aiEngineClient).chat(captor.capture());

        Map<String, Object> ctx = captor.getValue().context();
        assertNotNull(ctx);
        List<Map<String, Object>> ctxBudgets = (List<Map<String, Object>>) ctx.get("budgets");
        List<Map<String, Object>> ctxSubs = (List<Map<String, Object>>) ctx.get("subscriptions");
        assertEquals(1, ctxBudgets.size());
        assertEquals("Grocery", ctxBudgets.get(0).get("category"));
        assertEquals(new BigDecimal("3500.00"), ctxBudgets.get(0).get("remaining"));
        assertEquals(1, ctxSubs.size());
        assertEquals("Netflix", ctxSubs.get(0).get("name"));
    }
}
