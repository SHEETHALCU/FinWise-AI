package com.finwise.backend.model;

/**
 * User notification and currency preferences embedded inside {@link UserDocument}.
 */
public class UserPreferences {

    private String currency = "USD";
    private boolean renewalAlerts = true;
    private int renewalAlertDays = 3;
    private boolean budgetAlerts = true;
    private boolean aiWeeklyDigest = true;

    public UserPreferences() {
    }

    public UserPreferences(
            String currency,
            boolean renewalAlerts,
            int renewalAlertDays,
            boolean budgetAlerts,
            boolean aiWeeklyDigest
    ) {
        this.currency = currency;
        this.renewalAlerts = renewalAlerts;
        this.renewalAlertDays = renewalAlertDays;
        this.budgetAlerts = budgetAlerts;
        this.aiWeeklyDigest = aiWeeklyDigest;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public boolean isRenewalAlerts() {
        return renewalAlerts;
    }

    public void setRenewalAlerts(boolean renewalAlerts) {
        this.renewalAlerts = renewalAlerts;
    }

    public int getRenewalAlertDays() {
        return renewalAlertDays;
    }

    public void setRenewalAlertDays(int renewalAlertDays) {
        this.renewalAlertDays = renewalAlertDays;
    }

    public boolean isBudgetAlerts() {
        return budgetAlerts;
    }

    public void setBudgetAlerts(boolean budgetAlerts) {
        this.budgetAlerts = budgetAlerts;
    }

    public boolean isAiWeeklyDigest() {
        return aiWeeklyDigest;
    }

    public void setAiWeeklyDigest(boolean aiWeeklyDigest) {
        this.aiWeeklyDigest = aiWeeklyDigest;
    }
}
