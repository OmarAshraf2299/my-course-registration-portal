package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.service.SiteContentService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.hasKey;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Admin-editable branding text on the Sign In and Create Account pages. */
class SiteContentFeatureTest extends FeatureTestBase {
    @Autowired SiteContentService content;

    @AfterEach
    void restoreDefaults() {
        content.updateBranding(SiteContentService.BRANDING_DEFAULTS);
    }

    @Test @DisplayName("the public endpoint needs no login, has the defaults and no billing keys")
    void publicContentNeedsNoLoginAndHasDefaults() throws Exception {
        doGet("/api/public/site-content", null).andExpect(status().isOk())
                .andExpect(jsonPath("$.data['login.heading']").value("Welcome Back!"))
                .andExpect(jsonPath("$.data['register.feature1']").value("10K+ Students"))
                .andExpect(jsonPath("$.data", not(hasKey("billing.currency"))))
                .andExpect(jsonPath("$.data", not(hasKey("billing.ratePerCreditHour"))));
    }

    @Test @DisplayName("an admin edit shows on the public endpoint")
    void adminCanUpdateAndPublicSeesIt() throws Exception {
        Users admin = user("sc-admin", "ADMIN");
        doPut("/api/admin/site-content", admin, Map.of("login.heading", "Hello again!")).andExpect(status().isOk());
        doGet("/api/admin/site-content", admin).andExpect(jsonPath("$.data['login.heading']").value("Hello again!"));
        doGet("/api/public/site-content", null).andExpect(jsonPath("$.data['login.heading']").value("Hello again!"));
    }

    @Test @DisplayName("a student cannot edit site content")
    void studentCannotUpdate() throws Exception {
        doPut("/api/admin/site-content", user("sc-student", "STUDENT"), Map.of("login.heading", "x"))
                .andExpect(status().isForbidden());
    }

    @Test @DisplayName("unknown and billing keys are refused")
    void unknownKeyRejected() throws Exception {
        Users admin = user("sc-admin", "ADMIN");
        doPut("/api/admin/site-content", admin, Map.of("foo", "x")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Unknown setting: foo"));
        doPut("/api/admin/site-content", admin, Map.of("billing.currency", "USD")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Unknown setting: billing.currency"));
    }

    @Test @DisplayName("blank and over-long values are refused")
    void blankValueRejected() throws Exception {
        Users admin = user("sc-admin", "ADMIN");
        doPut("/api/admin/site-content", admin, Map.of("login.subtitle", "  ")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("login.subtitle cannot be empty"));
        doPut("/api/admin/site-content", admin, Map.of("login.subtitle", "x".repeat(2001)))
                .andExpect(status().isBadRequest());
    }

    @Test @DisplayName("seeding never overwrites an edited value")
    void seedDoesNotOverwriteEditedValue() {
        content.updateBranding(Map.of("register.heading", "Edited"));
        content.seedMissing();
        assertThat(content.getBranding().get("register.heading")).isEqualTo("Edited");
        assertThat(content.get("billing.ratePerCreditHour")).isEqualTo("1500");
    }
}
