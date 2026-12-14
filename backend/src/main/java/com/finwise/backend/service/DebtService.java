package com.finwise.backend.service;

import com.finwise.backend.dto.DebtDtos.CreateDebtRequest;
import com.finwise.backend.dto.DebtDtos.DebtResponse;
import com.finwise.backend.dto.DebtDtos.UpdateDebtRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.DebtDocument;
import com.finwise.backend.repository.DebtRepository;
import com.finwise.backend.util.DomainUtils;
import java.util.List;
import org.bson.types.ObjectId;
import org.springframework.stereotype.Service;

/**
 * Manages user debt accounts.
 */
@Service
public class DebtService {

    private final DebtRepository debtRepository;

    public DebtService(DebtRepository debtRepository) {
        this.debtRepository = debtRepository;
    }

    public List<DebtResponse> listDebts(ObjectId userId) {
        return debtRepository.findByUserId(userId)
                .stream()
                .map(DebtResponse::from)
                .toList();
    }

    public DebtResponse getDebt(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "debt");
        DebtDocument doc = debtRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Debt not found"));
        return DebtResponse.from(doc);
    }

    public DebtResponse createDebt(ObjectId userId, CreateDebtRequest request) {
        DebtDocument doc = new DebtDocument();
        doc.setUserId(userId);
        applyRequest(doc, request.name(), request.lender(), request.originalAmount(),
                request.balance(), request.apr(), request.minimumPayment(), request.dueDate());
        return DebtResponse.from(debtRepository.save(doc));
    }

    public DebtResponse updateDebt(ObjectId userId, String rawId, UpdateDebtRequest request) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "debt");
        DebtDocument doc = debtRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Debt not found"));
        applyRequest(doc, request.name(), request.lender(), request.originalAmount(),
                request.balance(), request.apr(), request.minimumPayment(), request.dueDate());
        return DebtResponse.from(debtRepository.save(doc));
    }

    public void deleteDebt(ObjectId userId, String rawId) {
        ObjectId id = DomainUtils.parseObjectId(rawId, "debt");
        long deleted = debtRepository.deleteByIdAndUserId(id, userId);
        if (deleted == 0) {
            throw new ResourceNotFoundException("Debt not found");
        }
    }

    private void applyRequest(
            DebtDocument doc,
            String name,
            String lender,
            java.math.BigDecimal originalAmount,
            java.math.BigDecimal balance,
            java.math.BigDecimal apr,
            java.math.BigDecimal minimumPayment,
            java.time.LocalDate dueDate
    ) {
        doc.setName(name.trim());
        doc.setLender(lender != null ? lender.trim() : null);
        doc.setPrincipal(DomainUtils.scaleMoney(originalAmount));   // originalAmount → principal
        doc.setBalance(DomainUtils.scaleMoney(balance));
        doc.setInterestRate(DomainUtils.scaleMoney(apr));           // apr → interestRate
        doc.setMinimumPayment(DomainUtils.scaleMoney(minimumPayment));
        doc.setDueDate(dueDate);
    }
}
