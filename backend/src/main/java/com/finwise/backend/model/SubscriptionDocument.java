package com.finwise.backend.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import org.springframework.data.mongodb.core.mapping.FieldType;

/**
 * MongoDB document for recurring user subscriptions ("subscriptions" collection).
 */
@Document(collection = "subscriptions")
@CompoundIndexes({
        @CompoundIndex(name = "subscriptions_userId_status", def = "{'userId': 1, 'status': 1}"),
        @CompoundIndex(name = "subscriptions_userId_nextRenewalDate", def = "{'userId': 1, 'nextRenewalDate': 1}"),
        @CompoundIndex(name = "subscriptions_userId_duplicateOfId", def = "{'userId': 1, 'duplicateOfId': 1}", sparse = true)
})
public class SubscriptionDocument {

    @Id
    private ObjectId id;

    private ObjectId userId;
    private String name;
    private String category;

    @Field(targetType = FieldType.DECIMAL128)
    private BigDecimal amount;

    private BillingCycle billingCycle;
    private LocalDate nextRenewalDate;
    private LocalDate lastChargedDate;
    private SubscriptionStatus status = SubscriptionStatus.ACTIVE;
    private String duplicateOf;
    private ObjectId duplicateOfId;
    private List<ObjectId> sourceTransactionIds = new ArrayList<>();
    private Double confidence;
    private Integer lastUsedDaysAgo;
    private String aiInsight;

    @CreatedDate
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    public SubscriptionDocument() {
    }

    public ObjectId getId() {
        return id;
    }

    public void setId(ObjectId id) {
        this.id = id;
    }

    public ObjectId getUserId() {
        return userId;
    }

    public void setUserId(ObjectId userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public BillingCycle getBillingCycle() {
        return billingCycle;
    }

    public void setBillingCycle(BillingCycle billingCycle) {
        this.billingCycle = billingCycle;
    }

    public LocalDate getNextRenewalDate() {
        return nextRenewalDate;
    }

    public void setNextRenewalDate(LocalDate nextRenewalDate) {
        this.nextRenewalDate = nextRenewalDate;
    }

    public LocalDate getLastChargedDate() {
        return lastChargedDate;
    }

    public void setLastChargedDate(LocalDate lastChargedDate) {
        this.lastChargedDate = lastChargedDate;
    }

    public SubscriptionStatus getStatus() {
        return status;
    }

    public void setStatus(SubscriptionStatus status) {
        this.status = status;
    }

    public String getDuplicateOf() {
        return duplicateOf;
    }

    public void setDuplicateOf(String duplicateOf) {
        this.duplicateOf = duplicateOf;
    }

    public ObjectId getDuplicateOfId() {
        return duplicateOfId;
    }

    public void setDuplicateOfId(ObjectId duplicateOfId) {
        this.duplicateOfId = duplicateOfId;
    }

    public List<ObjectId> getSourceTransactionIds() {
        return sourceTransactionIds;
    }

    public void setSourceTransactionIds(List<ObjectId> sourceTransactionIds) {
        this.sourceTransactionIds = sourceTransactionIds;
    }

    public Double getConfidence() {
        return confidence;
    }

    public void setConfidence(Double confidence) {
        this.confidence = confidence;
    }

    public Integer getLastUsedDaysAgo() {
        return lastUsedDaysAgo;
    }

    public void setLastUsedDaysAgo(Integer lastUsedDaysAgo) {
        this.lastUsedDaysAgo = lastUsedDaysAgo;
    }

    public String getAiInsight() {
        return aiInsight;
    }

    public void setAiInsight(String aiInsight) {
        this.aiInsight = aiInsight;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
