package com.finwise.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * MongoDB document for individual messages inside an assistant session ("assistant_messages" collection).
 */
@Document(collection = "assistant_messages")
@CompoundIndex(
        name = "assistant_messages_userId_sessionId_createdAt",
        def = "{'userId': 1, 'sessionId': 1, 'createdAt': 1}"
)
public class AssistantMessageDocument {

    @Id
    private ObjectId id;

    private ObjectId sessionId;
    private ObjectId userId;
    private MessageRole role;
    private String content;
    private List<String> highlights = new ArrayList<>();
    private Boolean usedLlm = Boolean.FALSE;

    @CreatedDate
    private Instant createdAt;

    public AssistantMessageDocument() {
    }

    public ObjectId getId() {
        return id;
    }

    public void setId(ObjectId id) {
        this.id = id;
    }

    public ObjectId getSessionId() {
        return sessionId;
    }

    public void setSessionId(ObjectId sessionId) {
        this.sessionId = sessionId;
    }

    public ObjectId getUserId() {
        return userId;
    }

    public void setUserId(ObjectId userId) {
        this.userId = userId;
    }

    public MessageRole getRole() {
        return role;
    }

    public void setRole(MessageRole role) {
        this.role = role;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public List<String> getHighlights() {
        return highlights;
    }

    public void setHighlights(List<String> highlights) {
        this.highlights = highlights;
    }

    public Boolean getUsedLlm() {
        return usedLlm;
    }

    public void setUsedLlm(Boolean usedLlm) {
        this.usedLlm = usedLlm;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
