package com.finwise.backend.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.finwise.backend.model.AssistantMessageDocument;
import com.finwise.backend.model.AssistantSessionDocument;
import com.finwise.backend.model.BillingCycle;
import com.finwise.backend.model.BudgetDocument;
import com.finwise.backend.model.DebtDocument;
import com.finwise.backend.model.FinancialGoalDocument;
import com.finwise.backend.model.MessageRole;
import com.finwise.backend.model.SubscriptionDocument;
import com.finwise.backend.model.SubscriptionStatus;
import com.finwise.backend.model.TransactionDocument;
import com.finwise.backend.model.TransactionType;
import com.finwise.backend.model.UserDocument;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.bson.Document;
import org.bson.types.Decimal128;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;

@SpringBootTest(properties = "spring.data.mongodb.auto-index-creation=true")
@EnabledIf("isLocalMongoReachable")
class MongoPersistenceIntegrationTest {

    @Autowired
    private MongoTemplate mongoTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private SubscriptionRepository subscriptionRepository;

    @Autowired
    private BudgetRepository budgetRepository;

    @Autowired
    private DebtRepository debtRepository;

    @Autowired
    private FinancialGoalRepository financialGoalRepository;

    @Autowired
    private AssistantSessionRepository assistantSessionRepository;

    @Autowired
    private AssistantMessageRepository assistantMessageRepository;

    private final List<ObjectId> createdUserIds = new ArrayList<>();

    @AfterEach
    void cleanupTestRecords() {
        if (createdUserIds.isEmpty()) {
            return;
        }
        Query byUserIds = Query.query(Criteria.where("userId").in(createdUserIds));
        mongoTemplate.remove(byUserIds, TransactionDocument.class);
        mongoTemplate.remove(byUserIds, SubscriptionDocument.class);
        mongoTemplate.remove(byUserIds, BudgetDocument.class);
        mongoTemplate.remove(byUserIds, DebtDocument.class);
        mongoTemplate.remove(byUserIds, FinancialGoalDocument.class);
        mongoTemplate.remove(byUserIds, AssistantMessageDocument.class);
        mongoTemplate.remove(byUserIds, AssistantSessionDocument.class);
        mongoTemplate.remove(Query.query(Criteria.where("_id").in(createdUserIds)), UserDocument.class);
        createdUserIds.clear();
    }

    @Test
    void persistsBigDecimalAsBsonDecimal128AndPopulatesAuditingFields() {
        UserDocument user = createTestUser("decimal-test");

        TransactionDocument tx = new TransactionDocument();
        tx.setUserId(user.getId());
        tx.setAmount(new BigDecimal("142.80"));
        tx.setType(TransactionType.EXPENSE);
        tx.setCategory("Groceries");
        tx.setMerchant("Whole Foods");
        tx.setNotes("Weekly groceries");
        tx.setDate(LocalDate.of(2026, 12, 13));

        TransactionDocument saved = transactionRepository.save(tx);

        assertNotNull(saved.getId());
        assertNotNull(saved.getCreatedAt());
        assertNotNull(saved.getUpdatedAt());

        Document rawBson = mongoTemplate.getCollection("transactions")
                .find(new Document("_id", saved.getId()))
                .first();
        assertNotNull(rawBson);
        Object rawAmount = rawBson.get("amount");
        assertInstanceOf(Decimal128.class, rawAmount);
        assertEquals(new BigDecimal("142.80"), ((Decimal128) rawAmount).bigDecimalValue());
        assertInstanceOf(ObjectId.class, rawBson.get("userId"));
        // _class must be absent — disabled via DefaultMongoTypeMapper(null) per SPRING-DATA-MONGODB.md
        assertTrue(!rawBson.containsKey("_class"), "_class field must not be persisted");
        // notes field must be persisted under the canonical key, not "description"
        assertEquals("Weekly groceries", rawBson.get("notes"));
        assertTrue(!rawBson.containsKey("description"), "description field must not appear in MongoDB");

        TransactionDocument reloaded = transactionRepository
                .findByIdAndUserId(saved.getId(), user.getId())
                .orElseThrow();
        assertEquals(new BigDecimal("142.80"), reloaded.getAmount());
        assertEquals(LocalDate.of(2026, 12, 13), reloaded.getDate());
        assertEquals(TransactionType.EXPENSE, reloaded.getType());
        assertEquals("Weekly groceries", reloaded.getNotes());
    }

    @Test
    void enforcesUserIdIsolationAcrossAllUserOwnedRepositories() {
        UserDocument owner = createTestUser("owner");
        UserDocument otherUser = createTestUser("other");

        TransactionDocument tx = new TransactionDocument();
        tx.setUserId(owner.getId());
        tx.setAmount(new BigDecimal("59.99"));
        tx.setType(TransactionType.EXPENSE);
        tx.setCategory("Subscriptions");
        tx.setMerchant("Adobe");
        tx.setDate(LocalDate.of(2026, 12, 5));
        tx = transactionRepository.save(tx);

        SubscriptionDocument sub = new SubscriptionDocument();
        sub.setUserId(owner.getId());
        sub.setName("Adobe Creative Cloud");
        sub.setCategory("Productivity");
        sub.setAmount(new BigDecimal("59.99"));
        sub.setBillingCycle(BillingCycle.MONTHLY);
        sub.setStatus(SubscriptionStatus.ACTIVE);
        sub.setNextRenewalDate(LocalDate.of(2027, 1, 5));
        sub.setSourceTransactionIds(List.of(tx.getId()));
        sub = subscriptionRepository.save(sub);

        BudgetDocument budget = new BudgetDocument();
        budget.setUserId(owner.getId());
        budget.setCategory("Subscriptions");
        budget.setLimitAmount(new BigDecimal("120.00"));
        budget.setSpent(new BigDecimal("59.99"));
        budget.setPeriodKey("2026-12");
        budget.setPeriod("December 2026");
        budget = budgetRepository.save(budget);

        DebtDocument debt = new DebtDocument();
        debt.setUserId(owner.getId());
        debt.setName("Student Loan");
        debt.setPrincipal(new BigDecimal("18000.00"));
        debt.setBalance(new BigDecimal("11400.00"));
        debt.setInterestRate(new BigDecimal("4.50"));
        debt.setMinimumPayment(new BigDecimal("215.00"));
        debt.setDueDate(LocalDate.of(2026, 12, 20));
        debt = debtRepository.save(debt);

        FinancialGoalDocument goal = new FinancialGoalDocument();
        goal.setUserId(owner.getId());
        goal.setTitle("Emergency Fund");
        goal.setTargetAmount(new BigDecimal("15000.00"));
        goal.setCurrentAmount(new BigDecimal("10850.00"));
        goal.setMonthlyContribution(new BigDecimal("450.00"));
        goal.setDeadline(LocalDate.of(2027, 6, 30));
        goal = financialGoalRepository.save(goal);

        AssistantSessionDocument session = new AssistantSessionDocument();
        session.setUserId(owner.getId());
        session.setTitle("Budget Check");
        session = assistantSessionRepository.save(session);

        AssistantMessageDocument msg = new AssistantMessageDocument();
        msg.setSessionId(session.getId());
        msg.setUserId(owner.getId());
        msg.setRole(MessageRole.USER);
        msg.setContent("How much am I spending on subscriptions?");
        assistantMessageRepository.save(msg);

        // Other user cannot access or delete owner's records
        assertTrue(transactionRepository.findByIdAndUserId(tx.getId(), otherUser.getId()).isEmpty());
        assertEquals(0, transactionRepository.deleteByIdAndUserId(tx.getId(), otherUser.getId()));
        assertTrue(transactionRepository.findByIdAndUserId(tx.getId(), owner.getId()).isPresent());

        assertTrue(subscriptionRepository.findByIdAndUserId(sub.getId(), otherUser.getId()).isEmpty());
        assertTrue(budgetRepository.findByIdAndUserId(budget.getId(), otherUser.getId()).isEmpty());
        assertTrue(debtRepository.findByIdAndUserId(debt.getId(), otherUser.getId()).isEmpty());
        assertTrue(financialGoalRepository.findByIdAndUserId(goal.getId(), otherUser.getId()).isEmpty());
        assertTrue(assistantSessionRepository.findByIdAndUserId(session.getId(), otherUser.getId()).isEmpty());
        assertTrue(assistantMessageRepository
                .findByUserIdAndSessionIdOrderByCreatedAtAsc(otherUser.getId(), session.getId())
                .isEmpty());

        // Owner can query messages chronologically
        assertEquals(
                1,
                assistantMessageRepository
                        .findByUserIdAndSessionIdOrderByCreatedAtAsc(owner.getId(), session.getId())
                        .size()
        );
    }

    @Test
    void enforcesUniqueEmailAndUniqueUserBudgetCategoryPeriodIndexes() {
        String email = "unique-" + UUID.randomUUID() + "@finwise.local";
        UserDocument first = new UserDocument();
        first.setEmail(email);
        first.setName("First");
        first.setPasswordHash("hashed");
        first = userRepository.save(first);
        createdUserIds.add(first.getId());

        UserDocument duplicateEmailUser = new UserDocument();
        duplicateEmailUser.setEmail(email);
        duplicateEmailUser.setName("Second");
        duplicateEmailUser.setPasswordHash("hashed");
        assertThrows(DuplicateKeyException.class, () -> userRepository.save(duplicateEmailUser));

        BudgetDocument b1 = new BudgetDocument();
        b1.setUserId(first.getId());
        b1.setCategory("Groceries");
        b1.setLimitAmount(new BigDecimal("550.00"));
        b1.setSpent(BigDecimal.ZERO);
        b1.setPeriodKey("2026-12");
        b1.setPeriod("December 2026");
        budgetRepository.save(b1);

        BudgetDocument b2 = new BudgetDocument();
        b2.setUserId(first.getId());
        b2.setCategory("Groceries");
        b2.setLimitAmount(new BigDecimal("600.00"));
        b2.setSpent(BigDecimal.ZERO);
        b2.setPeriodKey("2026-12");
        b2.setPeriod("December 2026");
        assertThrows(DuplicateKeyException.class, () -> budgetRepository.save(b2));
    }

    private UserDocument createTestUser(String prefix) {
        UserDocument user = new UserDocument();
        user.setEmail(prefix + "-" + UUID.randomUUID() + "@finwise.local");
        user.setName("Test " + prefix);
        user.setPasswordHash("placeholder-hash");
        user.setMonthlyIncomeTarget(new BigDecimal("6000.00"));
        UserDocument saved = userRepository.save(user);
        createdUserIds.add(saved.getId());
        return saved;
    }

    static boolean isLocalMongoReachable() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("127.0.0.1", 27017), 1000);
            return true;
        } catch (IOException ex) {
            return false;
        }
    }
}
