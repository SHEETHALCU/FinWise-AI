package com.finwise.backend.service;

import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.dto.UserDtos.UpdatePreferencesRequest;
import com.finwise.backend.dto.UserDtos.UpdateProfileRequest;
import com.finwise.backend.exception.ResourceNotFoundException;
import com.finwise.backend.model.UserDocument;
import com.finwise.backend.model.UserPreferences;
import com.finwise.backend.repository.UserRepository;
import com.finwise.backend.util.DomainUtils;
import java.util.Locale;
import org.bson.types.ObjectId;
import org.springframework.stereotype.Service;

/**
 * Manages authenticated user profile and preferences updates.
 */
@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public UserProfileResponse getProfile(ObjectId userId) {
        UserDocument user = findUser(userId);
        return UserProfileResponse.from(user);
    }

    public UserProfileResponse updateProfile(ObjectId userId, UpdateProfileRequest request) {
        UserDocument user = findUser(userId);
        user.setName(request.name().trim());
        if (request.monthlyIncomeTarget() != null) {
            user.setMonthlyIncomeTarget(DomainUtils.scaleMoney(request.monthlyIncomeTarget()));
        }
        UserDocument saved = userRepository.save(user);
        return UserProfileResponse.from(saved);
    }

    public UserPreferences updatePreferences(ObjectId userId, UpdatePreferencesRequest request) {
        UserDocument user = findUser(userId);
        UserPreferences prefs = user.getPreferences() != null
                ? user.getPreferences()
                : new UserPreferences();

        if (request.currency() != null && !request.currency().isBlank()) {
            prefs.setCurrency(request.currency().trim().toUpperCase(Locale.ROOT));
        }
        if (request.renewalAlerts() != null) {
            prefs.setRenewalAlerts(request.renewalAlerts());
        }
        if (request.renewalAlertDays() != null) {
            prefs.setRenewalAlertDays(request.renewalAlertDays());
        }
        if (request.budgetAlerts() != null) {
            prefs.setBudgetAlerts(request.budgetAlerts());
        }
        if (request.aiWeeklyDigest() != null) {
            prefs.setAiWeeklyDigest(request.aiWeeklyDigest());
        }

        user.setPreferences(prefs);
        UserDocument saved = userRepository.save(user);
        return saved.getPreferences();
    }

    private UserDocument findUser(ObjectId userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
