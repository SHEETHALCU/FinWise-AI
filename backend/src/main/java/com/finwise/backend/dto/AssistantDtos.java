package com.finwise.backend.dto;

import com.finwise.backend.model.AssistantMessageDocument;
import com.finwise.backend.model.AssistantSessionDocument;
import com.finwise.backend.model.MessageRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

/**
 * Request and response DTOs for assistant sessions and messages.
 * Follows INTEGRATION-CONTRACTS.md §2 assistant section.
 */
public final class AssistantDtos {

    private AssistantDtos() {
    }

    // ── Sessions ──────────────────────────────────────────────────────────────

    public record CreateSessionRequest(
            @Size(max = 200, message = "Title must be at most 200 characters")
            String title
    ) {
    }

    public record SessionResponse(
            String id,
            String title,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static SessionResponse from(AssistantSessionDocument doc) {
            return new SessionResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getTitle(),
                    doc.getCreatedAt(),
                    doc.getUpdatedAt()
            );
        }
    }

    // ── Messages ──────────────────────────────────────────────────────────────

    /**
     * Public message send request.
     * Contract: {@code POST /api/v1/assistant/messages} body {@code { "message", "sessionId?" }}.
     */
    public record SendMessageRequest(
            @NotBlank(message = "Message is required")
            @Size(max = 4000, message = "Message must be at most 4000 characters")
            String message,

            String sessionId   // optional; null → reuse latest or create
    ) {
    }

    /**
     * Response for a single message.
     * Contract: {@code createdAt} maps to API field {@code timestamp}.
     */
    public record MessageResponse(
            String id,
            String sessionId,
            MessageRole role,
            String content,
            List<String> highlights,
            Boolean usedLlm,
            Instant timestamp     // createdAt → timestamp per contract
    ) {
        public static MessageResponse from(AssistantMessageDocument doc) {
            return new MessageResponse(
                    doc.getId() != null ? doc.getId().toHexString() : null,
                    doc.getSessionId() != null ? doc.getSessionId().toHexString() : null,
                    doc.getRole(),
                    doc.getContent(),
                    doc.getHighlights(),
                    doc.getUsedLlm(),
                    doc.getCreatedAt()
            );
        }
    }

    /** Response envelope returned after a successful message send. */
    public record SendMessageResponse(
            MessageResponse userMessage,
            MessageResponse assistantMessage
    ) {
    }
}
