package io.khadijah.smartcoursehub;

import com.fasterxml.jackson.databind.JsonNode;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.PaymentRepository;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Simulated card checkout, receipts and the admin billing overview. */
@Transactional
class PaymentFeatureTest extends FeatureTestBase {
    static final String EXPIRY = YearMonth.now().plusYears(2).format(DateTimeFormatter.ofPattern("MM/yy"));
    @Autowired PaymentRepository payments;
    @Autowired TuitionChargeRepository charges;

    Users instructor;
    Sections section;

    @BeforeEach
    void data() {
        instructor = user("pf-ins", "INSTRUCTOR");
        section = section(course("PF1", 3), instructor, 10);
    }

    private Map<String, Object> pay(String card, Object expected) {
        Map<String, Object> m = new HashMap<>();
        m.put("cardholderName", "Sara Hassan");
        m.put("cardNumber", card);
        m.put("expiry", EXPIRY);
        m.put("cvc", "123");
        m.put("expectedAmount", expected);
        return m;
    }

    private Users enrolledStudent(String name) throws Exception {
        Users s = user(name, "STUDENT");
        enroll(s, section);
        return s;
    }

    @Test @DisplayName("a successful payment clears the balance, issues a receipt and marks the course paid")
    void successPaysFullBalanceAndIssuesReceipt() throws Exception {
        Users s = enrolledStudent("pf-s");
        doGet("/api/student/billing", s).andExpect(jsonPath("$.data.balance").value(4500.00))
                .andExpect(jsonPath("$.data.currency").value("EGP"));
        JsonNode p = data(doPost("/api/student/billing/pay", s, pay("4242 4242 4242 4242", "4500.00"))
                .andExpect(status().isOk()));
        assertThat(p.path("receiptNumber").asText()).matches("RCPT-\\d{4}-\\d{6}");
        assertThat(p.path("status").asText()).isEqualTo("SUCCEEDED");
        assertThat(p.path("cardLast4").asText()).isEqualTo("4242");
        doGet("/api/student/billing", s).andExpect(jsonPath("$.data.balance").value(0))
                .andExpect(jsonPath("$.data.charges[0].paymentState").value("PAID"));
        doGet("/api/student/billing/receipts/" + p.path("receiptNumber").asText(), s).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.payment.amount").value(4500.00))
                .andExpect(jsonPath("$.data.charges[0].courseCode").exists());
    }

    @Test @DisplayName("a declined card answers 402 and the attempt is recorded")
    void declinedCardIs402AndRecorded() throws Exception {
        Users s = enrolledStudent("pf-s");
        doPost("/api/student/billing/pay", s, pay("4000000000000002", "4500.00")).andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.message").value("Your card was declined"));
        List<Payment> list = payments.findByStudentIdOrderByCreatedAtDescIdDesc(s.getId());
        assertThat(list).singleElement().satisfies(x -> {
            assertThat(x.getStatus()).isEqualTo(PaymentStatus.DECLINED);
            assertThat(x.getReceiptNumber()).isNull();
        });
        doGet("/api/student/billing", s).andExpect(jsonPath("$.data.balance").value(4500.00));
    }

    @Test @DisplayName("insufficient funds answers 402")
    void insufficientFundsIs402() throws Exception {
        doPost("/api/student/billing/pay", enrolledStudent("pf-s"), pay("4000000000009995", "4500.00"))
                .andExpect(status().isPaymentRequired()).andExpect(jsonPath("$.message").value("Insufficient funds"));
    }

    @Test @DisplayName("the full card number is never stored")
    void storedRowHasOnlyLast4() throws Exception {
        Users s = enrolledStudent("pf-s");
        doPost("/api/student/billing/pay", s, pay("4242424242424242", "4500.00")).andExpect(status().isOk());
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT * FROM payments WHERE student_id = ?", s.getId());
        assertThat(rows).isNotEmpty();
        for (Map<String, Object> row : rows) {
            for (Object v : row.values()) {
                assertThat(String.valueOf(v)).doesNotContain("4242424242424242").doesNotContain("123/");
            }
        }
    }

    @Test @DisplayName("paying the same balance twice is refused the second time")
    void secondPaymentForSameBalanceIsRefused() throws Exception {
        Users s = enrolledStudent("pf-s");
        doPost("/api/student/billing/pay", s, pay("4242424242424242", "4500.00")).andExpect(status().isOk());
        doPost("/api/student/billing/pay", s, pay("4242424242424242", "4500.00")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You have nothing to pay"));
        assertThat(payments.findByStudentIdOrderByCreatedAtDescIdDesc(s.getId())).hasSize(1);
    }

    @Test @DisplayName("a payment for an out-of-date amount is refused")
    void payWithStaleExpectedAmountIsRefused() throws Exception {
        Users s = enrolledStudent("pf-s");
        enroll(s, section(course("PF2", 2), instructor, 10));
        doPost("/api/student/billing/pay", s, pay("4242424242424242", "4500.00")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Your balance changed. Please review it and pay again."));
        assertThat(payments.findByStudentIdOrderByCreatedAtDescIdDesc(s.getId())).isEmpty();
    }

    @Test @DisplayName("with nothing owed, paying is refused")
    void zeroBalanceIs400() throws Exception {
        doPost("/api/student/billing/pay", user("pf-s", "STUDENT"), pay("4242424242424242", "0"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("You have nothing to pay"));
    }

    @Test @DisplayName("another student's receipt is not found")
    void otherStudentsReceiptIs404() throws Exception {
        Users s = enrolledStudent("pf-s");
        String receipt = data(doPost("/api/student/billing/pay", s, pay("4242424242424242", "4500.00")))
                .path("receiptNumber").asText();
        doGet("/api/student/billing/receipts/" + receipt, user("pf-other", "STUDENT")).andExpect(status().isNotFound());
    }

    @Test @DisplayName("admin settings are validated and the currency locks once charges exist")
    void adminSettingsValidation() throws Exception {
        Users admin = user("pf-admin", "ADMIN");
        enrolledStudent("pf-s");
        doPut("/api/admin/billing/settings", admin, Map.of("ratePerCreditHour", 0, "currency", "EGP"))
                .andExpect(status().isBadRequest());
        doPut("/api/admin/billing/settings", admin, Map.of("ratePerCreditHour", 100001, "currency", "EGP"))
                .andExpect(status().isBadRequest());
        doPut("/api/admin/billing/settings", admin, Map.of("ratePerCreditHour", 1600, "currency", "usd"))
                .andExpect(status().isBadRequest());
        doPut("/api/admin/billing/settings", admin, Map.of("ratePerCreditHour", 1600, "currency", "USD"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Currency cannot change after charges exist"));
        doPut("/api/admin/billing/settings", admin, Map.of("ratePerCreditHour", 1600, "currency", "EGP"))
                .andExpect(status().isOk());
        doGet("/api/admin/billing", admin).andExpect(jsonPath("$.data.rate").value(1600))
                .andExpect(jsonPath("$.data.currencyLocked").value(true));
        doPut("/api/admin/billing/settings", user("pf-s2", "STUDENT"), Map.of("ratePerCreditHour", 1, "currency", "EGP"))
                .andExpect(status().isForbidden());
    }

    @Test @DisplayName("the admin overview shows each student's charges, payments and course states")
    void adminOverviewTotals() throws Exception {
        Users admin = user("pf-admin", "ADMIN");
        Users paid = enrolledStudent("pf-paid"), owing = enrolledStudent("pf-owing");
        doPost("/api/student/billing/pay", paid, pay("4242424242424242", "4500.00")).andExpect(status().isOk());
        JsonNode d = data(doGet("/api/admin/billing", admin).andExpect(status().isOk()));
        assertThat(d.path("collected").asDouble()).isGreaterThanOrEqualTo(4500);
        assertThat(d.path("outstanding").asDouble()).isGreaterThanOrEqualTo(4500);
        JsonNode p = row(d, paid), o = row(d, owing);
        assertThat(p.path("balance").asDouble()).isZero();
        assertThat(p.path("paid").asDouble()).isEqualTo(4500);
        assertThat(o.path("balance").asDouble()).isEqualTo(4500);
        assertThat(o.path("creditHours").asInt()).isEqualTo(3);
        assertThat(o.path("courses").get(0).path("paymentState").asText()).isEqualTo("UNPAID");
        assertThat(o.path("courses").get(0).path("freeLecturesRemaining").asInt()).isEqualTo(2);
        assertThat(o.path("courses").get(0).path("access").asText()).isEqualTo("OPEN");
        assertThat(d.path("recentPayments").get(0).path("cardLast4").asText()).isEqualTo("4242");
    }

    private static JsonNode row(JsonNode d, Users u) {
        return StreamSupport.stream(d.path("students").spliterator(), false)
                .filter(n -> n.path("studentId").asLong() == u.getId()).findFirst().orElseThrow();
    }
}
