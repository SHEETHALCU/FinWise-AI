package com.finwise.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.finwise.backend.config.SecurityConfig;
import com.finwise.backend.dto.AssistantDtos.MessageResponse;
import com.finwise.backend.dto.AssistantDtos.SendMessageResponse;
import com.finwise.backend.dto.AssistantDtos.SessionResponse;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.MessageRole;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.security.JwtAuthenticationFilter;
import com.finwise.backend.security.JwtService;
import com.finwise.backend.service.AssistantService;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(AssistantController.class)
@Import({SecurityConfig.class, JwtService.class, JwtAuthenticationFilter.class})
class AssistantControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired JwtService jwtService;
    @MockitoBean AssistantService assistantService;
    @MockitoBean UserRepository userRepository;

    private ObjectId userId;
    private String validToken;

    @BeforeEach
    void setUp() {
        userId = new ObjectId();
        UserDocument user = new UserDocument();
        user.setId(userId);
        user.setName("Test");
        user.setEmail("test@finwise.ai");
        user.setPasswordHash("hashed");
        validToken = jwtService.generateToken(user);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    }

    private SessionResponse sampleSession(ObjectId id) {
        return new SessionResponse(id.toHexString(), "New chat",
                Instant.now(), Instant.now());
    }

    private MessageResponse sampleMessage(ObjectId id, MessageRole role, String content) {
        return new MessageResponse(id.toHexString(), new ObjectId().toHexString(),
                role, content, List.of(), false, Instant.now());
    }

    // ── Sessions ──────────────────────────────────────────────────────────────

    @Test
    void createSession_withoutToken_returns401() throws Exception {
        mockMvc.perform(post("/api/v1/assistant/sessions")).andExpect(status().isUnauthorized());
    }

    @Test
    void createSession_withValidToken_returns201() throws Exception {
        ObjectId sessionId = new ObjectId();
        when(assistantService.createSession(eq(userId), any())).thenReturn(sampleSession(sessionId));

        mockMvc.perform(post("/api/v1/assistant/sessions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Budget Review"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(sessionId.toHexString()))
                .andExpect(jsonPath("$.title").value("New chat"));
    }

    @Test
    void listSessions_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/assistant/sessions")).andExpect(status().isUnauthorized());
    }

    @Test
    void listSessions_withValidToken_returns200AndList() throws Exception {
        ObjectId sessionId = new ObjectId();
        when(assistantService.listSessions(userId)).thenReturn(List.of(sampleSession(sessionId)));

        mockMvc.perform(get("/api/v1/assistant/sessions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(sessionId.toHexString()));
    }

    @Test
    void deleteSession_withValidToken_returns204() throws Exception {
        ObjectId sessionId = new ObjectId();
        doNothing().when(assistantService).deleteSession(userId, sessionId.toHexString());

        mockMvc.perform(delete("/api/v1/assistant/sessions/" + sessionId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void deleteSession_whenNotFound_returns404() throws Exception {
        ObjectId sessionId = new ObjectId();
        doThrow(new ResourceNotFoundException("Session not found"))
                .when(assistantService).deleteSession(userId, sessionId.toHexString());

        mockMvc.perform(delete("/api/v1/assistant/sessions/" + sessionId.toHexString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isNotFound());
    }

    // ── Messages ──────────────────────────────────────────────────────────────

    @Test
    void getMessages_withoutToken_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/assistant/sessions/default/messages"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getMessages_withValidToken_returns200() throws Exception {
        ObjectId sessionId = new ObjectId();
        MessageResponse msg = sampleMessage(new ObjectId(), MessageRole.USER, "Hello");
        when(assistantService.getMessages(userId, sessionId.toHexString()))
                .thenReturn(List.of(msg));

        mockMvc.perform(get("/api/v1/assistant/sessions/" + sessionId.toHexString() + "/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].role").value("user"))
                .andExpect(jsonPath("$[0].content").value("Hello"));
    }

    @Test
    void sendMessage_withoutToken_returns401() throws Exception {
        mockMvc.perform(post("/api/v1/assistant/messages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Hi"}
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void sendMessage_withValidPayload_returns201() throws Exception {
        MessageResponse userMsg = sampleMessage(new ObjectId(), MessageRole.USER, "What is my spending?");
        MessageResponse assistantMsg = sampleMessage(new ObjectId(), MessageRole.ASSISTANT, "You spent $500.");
        SendMessageResponse response = new SendMessageResponse(userMsg, assistantMsg);
        when(assistantService.sendMessage(eq(userId), any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/assistant/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"What is my spending?"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.assistantMessage.content").value("You spent $500."))
                .andExpect(jsonPath("$.userMessage.role").value("user"));
    }

    @Test
    void sendMessage_withBlankMessage_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/assistant/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":""}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.validationErrors.message").exists());
    }

    @Test
    void sendMessage_withNoSession_returns201AndCreatesImplicitSession() throws Exception {
        MessageResponse userMsg = sampleMessage(new ObjectId(), MessageRole.USER, "Hi");
        MessageResponse assistantMsg = sampleMessage(new ObjectId(), MessageRole.ASSISTANT, "Hello!");
        SendMessageResponse response = new SendMessageResponse(userMsg, assistantMsg);
        when(assistantService.sendMessage(eq(userId), any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/assistant/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + validToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message":"Hi"}
                                """))
                .andExpect(status().isCreated());
    }
}
