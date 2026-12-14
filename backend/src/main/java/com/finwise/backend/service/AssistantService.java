package com.finwise.backend.service;

import com.finwise.backend.dto.AiEngineDtos.AiDebtItem;
import com.finwise.backend.dto.AiEngineDtos.AiSavingsGoal;
import com.finwise.backend.dto.AiEngineDtos.AiTransaction;
import com.finwise.backend.dto.AiEngineDtos.AssistantChatRequest;
import com.finwise.backend.dto.AiEngineDtos.AssistantChatResponse;
import com.finwise.backend.dto.AssistantDtos.CreateSessionRequest;
import com.finwise.backend.dto.AssistantDtos.MessageResponse;
import com.finwise.backend.dto.AssistantDtos.SendMessageRequest;
import com.finwise.backend.dto.AssistantDtos.SendMessageResponse;
import com.finwise.backend.dto.AssistantDtos.SessionResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.AssistantMessageDocument;
import com.finwise.backend.model.AssistantSessionDocument;
import com.finwise.backend.model.DebtDocument;
import com.finwise.backend.model.FinancialGoalDocument;
import com.finwise.backend.model.MessageRole;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.AssistantMessageRepository;
import com.finwise.backend.repository.AssistantSessionRepository;
import com.finwise.backend.repository.DebtRepository;
import com.finwise.backend.repository.FinancialGoalRepository;
import com.finwise.backend.repository.TransactionRepository;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.util.AiMapper;
import com.finwise.backend.util.DomainUtils;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Manages assistant sessions and messages, delegating chat generation to the AI engine.
 *
 * <p>Session lifecycle (DATA-MODEL §A):
 * <ul>
 *   <li>Explicit create via {@code POST /sessions}.</li>
 *   <li>Implicit create when sending a message without a sessionId: reuse the user's latest
 *       session by {@code updatedAt}, or create one if none exists.</li>
 *   <li>Deleting a session also deletes all its messages.</li>
 * </ul>
 */
@Service
public class AssistantService {

    private static final Logger log = LoggerFactory.getLogger(AssistantService.class);
    private static final String DEFAULT_SESSION_TITLE = "New chat";
    private static final String FALLBACK_ANSWER =
            "I'm unable to process your request right now. Please try again later.";

    private final AssistantSessionRepository sessionRepository;
    private final AssistantMessageRepository messageRepository;
    private final TransactionRepository transactionRepository;
    private final DebtRepository debtRepository;
    private final FinancialGoalRepository goalRepository;
    private final UserRepository userRepository;
    private final AiEngineClient aiEngineClient;

    public AssistantService(
            AssistantSessionRepository sessionRepository,
            AssistantMessageRepository messageRepository,
            TransactionRepository transactionRepository,
            DebtRepository debtRepository,
            FinancialGoalRepository goalRepository,
            UserRepository userRepository,
            AiEngineClient aiEngineClient
    ) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.transactionRepository = transactionRepository;
        this.debtRepository = debtRepository;
        this.goalRepository = goalRepository;
        this.userRepository = userRepository;
        this.aiEngineClient = aiEngineClient;
    }

    // ── Sessions ──────────────────────────────────────────────────────────────

    public SessionResponse createSession(ObjectId userId, CreateSessionRequest request) {
        AssistantSessionDocument session = new AssistantSessionDocument();
        session.setUserId(userId);
        String title = (request != null && request.title() != null && !request.title().isBlank())
                ? request.title().trim()
                : DEFAULT_SESSION_TITLE;
        session.setTitle(title);
        return SessionResponse.from(sessionRepository.save(session));
    }

    public List<SessionResponse> listSessions(ObjectId userId) {
        return sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)
                .stream()
                .map(SessionResponse::from)
                .toList();
    }

    public void deleteSession(ObjectId userId, String rawId) {
        ObjectId sessionId = DomainUtils.parseObjectId(rawId, "session");
        AssistantSessionDocument session = sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found"));
        // Delete messages first, then session
        messageRepository.deleteByUserIdAndSessionId(userId, session.getId());
        sessionRepository.deleteByIdAndUserId(sessionId, userId);
    }

    // ── Messages ──────────────────────────────────────────────────────────────

    public List<MessageResponse> getMessages(ObjectId userId, String rawSessionId) {
        ObjectId sessionId = resolveSessionId(userId, rawSessionId);
        return messageRepository.findByUserIdAndSessionIdOrderByCreatedAtAsc(userId, sessionId)
                .stream()
                .map(MessageResponse::from)
                .toList();
    }

    public SendMessageResponse sendMessage(ObjectId userId, SendMessageRequest request) {
        // 1. Resolve / create session
        ObjectId sessionId = resolveOrCreateSession(userId, request.sessionId());

        // 2. Persist user message
        AssistantMessageDocument userMsg = new AssistantMessageDocument();
        userMsg.setUserId(userId);
        userMsg.setSessionId(sessionId);
        userMsg.setRole(MessageRole.USER);
        userMsg.setContent(request.message().trim());
        AssistantMessageDocument savedUserMsg = messageRepository.save(userMsg);

        // 3. Call AI engine
        AssistantChatResponse aiResponse = callAiEngine(userId, request.message());

        // 4. Persist assistant message
        String answer = (aiResponse != null && aiResponse.answer() != null)
                ? aiResponse.answer()
                : FALLBACK_ANSWER;
        boolean usedLlm = aiResponse != null && aiResponse.usedLlm();

        AssistantMessageDocument assistantMsg = new AssistantMessageDocument();
        assistantMsg.setUserId(userId);
        assistantMsg.setSessionId(sessionId);
        assistantMsg.setRole(MessageRole.ASSISTANT);
        assistantMsg.setContent(answer);
        assistantMsg.setUsedLlm(usedLlm);
        AssistantMessageDocument savedAssistantMsg = messageRepository.save(assistantMsg);

        // 5. Touch session updatedAt — force a save to trigger @LastModifiedDate
        touchSession(sessionId, userId);

        return new SendMessageResponse(
                MessageResponse.from(savedUserMsg),
                MessageResponse.from(savedAssistantMsg)
        );
    }

    // ── Internal helpers ──────────────────────────────────────────────────────

    /**
     * Resolves a session ID from a raw string, supporting the {@code "default"} alias.
     */
    private ObjectId resolveSessionId(ObjectId userId, String rawSessionId) {
        if (rawSessionId == null || rawSessionId.equalsIgnoreCase("default")) {
            return sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)
                    .stream()
                    .findFirst()
                    .map(AssistantSessionDocument::getId)
                    .orElseThrow(() -> new ResourceNotFoundException("No sessions found"));
        }
        ObjectId sessionId = DomainUtils.parseObjectId(rawSessionId, "session");
        sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found"));
        return sessionId;
    }

    /**
     * Resolves an existing session or creates one if none exists.
     * Supports the {@code "default"} alias and null (implicit create).
     */
    private ObjectId resolveOrCreateSession(ObjectId userId, String rawSessionId) {
        if (rawSessionId == null || rawSessionId.isBlank()) {
            // No sessionId: use the latest or create
            Optional<AssistantSessionDocument> latest =
                    sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)
                            .stream()
                            .findFirst();
            if (latest.isPresent()) {
                return latest.get().getId();
            }
            // No sessions exist — create one
            AssistantSessionDocument newSession = new AssistantSessionDocument();
            newSession.setUserId(userId);
            newSession.setTitle(DEFAULT_SESSION_TITLE);
            return sessionRepository.save(newSession).getId();
        }
        if (rawSessionId.equalsIgnoreCase("default")) {
            // "default" alias also uses the latest or creates
            return resolveOrCreateSession(userId, null);
        }
        // Specific session ID provided — validate ownership
        ObjectId sessionId = DomainUtils.parseObjectId(rawSessionId, "session");
        sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found"));
        return sessionId;
    }

    private void touchSession(ObjectId sessionId, ObjectId userId) {
        sessionRepository.findByIdAndUserId(sessionId, userId).ifPresent(session -> {
            // @LastModifiedDate requires a save to fire; set any field to trigger it
            session.setTitle(session.getTitle() != null ? session.getTitle() : DEFAULT_SESSION_TITLE);
            sessionRepository.save(session);
        });
    }

    private AssistantChatResponse callAiEngine(ObjectId userId, String message) {
        try {
            UserDocument user = userRepository.findById(userId).orElse(null);
            String currency = (user != null && user.getPreferences() != null)
                    ? user.getPreferences().getCurrency()
                    : "USD";
            Float monthlyIncome = (user != null && user.getMonthlyIncomeTarget() != null)
                    ? user.getMonthlyIncomeTarget().floatValue()
                    : null;

            List<TransactionDocument> transactions =
                    transactionRepository.findByUserIdOrderByDateDesc(userId);
            List<AiTransaction> aiTxs = AiMapper.toAiTransactions(transactions, currency);

            List<DebtDocument> debts = debtRepository.findByUserId(userId);
            List<AiDebtItem> aiDebts = debts.stream()
                    .map(AiMapper::toAiDebtItem)
                    .toList();

            List<FinancialGoalDocument> goals = goalRepository.findByUserId(userId);
            List<AiSavingsGoal> aiGoals = goals.stream()
                    .map(AiMapper::toAiSavingsGoal)
                    .toList();

            AssistantChatRequest aiRequest = new AssistantChatRequest(
                    userId.toHexString(),
                    message,
                    null,
                    aiTxs,
                    monthlyIncome,
                    aiDebts,
                    aiGoals
            );

            return aiEngineClient.chat(aiRequest);
        } catch (Exception ex) {
            log.error("Error assembling AI chat request for userId={}", userId, ex);
            return null;
        }
    }
}
