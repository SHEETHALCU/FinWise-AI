package com.finwise.backend.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import com.finwise.backend.dto.AuthDtos.UserProfileResponse;
import com.finwise.backend.model.UserDocument;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;

/**
 * Unit tests for AuthDtos.UserProfileResponse field mapping (fix #2).
 *
 * Contract (INTEGRATION-CONTRACTS.md §2 users):
 *   accountRole ← users.role  (auth: "user" | "admin")
 *   plan        ← users.plan  (product tier label)
 *   role        ← users.plan  (legacy UI field — maps from plan until frontend renames)
 */
class AuthDtosTest {

    @Test
    void from_mapsAccountRoleFromUserRole_andPlanAndLegacyRoleFromUserPlan() {
        UserDocument user = new UserDocument();
        user.setId(new ObjectId());
        user.setName("Priya");
        user.setEmail("priya@finwise.ai");
        user.setRole("admin");
        user.setPlan("Pro Plan");

        UserProfileResponse response = UserProfileResponse.from(user);

        // accountRole must reflect the authentication role
        assertEquals("admin", response.accountRole(),
                "accountRole must come from users.role");

        // plan must reflect the product tier
        assertEquals("Pro Plan", response.plan(),
                "plan must come from users.plan");

        // legacy role field must come from plan, not from auth role
        assertEquals("Pro Plan", response.role(),
                "legacy role field must come from users.plan (not users.role)");
    }

    @Test
    void from_defaultUserDocument_legacyRoleMatchesPlan() {
        // Default UserDocument sets role="user" and plan="Personal Plan"
        UserDocument user = new UserDocument();
        user.setId(new ObjectId());
        user.setName("Dev");
        user.setEmail("dev@finwise.ai");
        // role and plan use defaults from UserDocument constructor

        UserProfileResponse response = UserProfileResponse.from(user);

        assertEquals("user", response.accountRole());
        assertEquals("Personal Plan", response.plan());
        // legacy role must equal plan, not "user"
        assertEquals("Personal Plan", response.role(),
                "legacy role must equal plan ('Personal Plan'), not the auth role ('user')");
    }

    @Test
    void from_nullId_producesNullIdInResponse() {
        UserDocument user = new UserDocument();
        // id is null
        user.setName("No Id");
        user.setEmail("noid@finwise.ai");

        UserProfileResponse response = UserProfileResponse.from(user);

        assertNull(response.id());
    }
}
