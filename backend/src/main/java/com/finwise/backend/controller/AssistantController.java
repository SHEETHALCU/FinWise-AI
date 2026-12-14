package com.finwise.backend.controller;

import com.finwise.backend.dto.AssistantDtos.CreateSessionRequest;
import com.finwise.backend.dto.AssistantDtos.MessageResponse;
import com.finwise.backend.dto.AssistantDtos.SendMessageRequest;
import com.finwise.backend.dto.AssistantDtos.SendMessageResponse;
import com.finwise.backend.dto.AssistantDtos.SessionResponse;
import com.finwise.backend.security.SecurityUtils;
import com.finwise.backend.service.AssistantService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for the AI assistant: session lifecycle and message exchange.
 * All endpoints require a valid Bearer JWT; userId is always taken from the token.
 *
 * <p>Supported session ID values:
 * <ul>
 *   <li>Valid 24-character hex ObjectId → specific session</li>
 *   <li>{@code "default"} → the user's most-recently updated session</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/assistant")
public class AssistantController {

    private final AssistantService assistantService;

    public AssistantController(AssistantService assistantService) {
        this.assistantService = assistantService;
    }

    // ── Sessions ──────────────────────────────────────────────────────────────

    @PostMapping("/sessions")
    public ResponseEntity<SessionResponse> createSession(
            @RequestBody(required = false) CreateSessionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                assistantService.createSession(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }

    @GetMapping("/sessions")
    public ResponseEntity<List<SessionResponse>> listSessions() {
        return ResponseEntity.ok(
                assistantService.listSessions(SecurityUtils.getAuthenticatedUserId())
        );
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<Void> deleteSession(@PathVariable String id) {
        assistantService.deleteSession(SecurityUtils.getAuthenticatedUserId(), id);
        return ResponseEntity.noContent().build();
    }

    // ── Messages ──────────────────────────────────────────────────────────────

    /**
     * Returns messages for a session, ordered by {@code createdAt} ascending.
     * Use {@code id = "default"} to query the user's latest session.
     */
    @GetMapping("/sessions/{id}/messages")
    public ResponseEntity<List<MessageResponse>> getMessages(@PathVariable String id) {
        return ResponseEntity.ok(
                assistantService.getMessages(SecurityUtils.getAuthenticatedUserId(), id)
        );
    }

    /**
     * Sends a user message, calls the AI engine, and persists both the user and
     * assistant messages. If {@code sessionId} is absent or {@code "default"},
     * the most-recent session is reused or a new one is created.
     */
    @PostMapping("/messages")
    public ResponseEntity<SendMessageResponse> sendMessage(
            @Valid @RequestBody SendMessageRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                assistantService.sendMessage(SecurityUtils.getAuthenticatedUserId(), request)
        );
    }
}
