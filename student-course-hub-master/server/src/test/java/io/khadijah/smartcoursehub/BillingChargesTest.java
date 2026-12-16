package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.PaymentRepository;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import io.khadijah.smartcoursehub.service.BillingService;
import io.khadijah.smartcoursehub.service.SectionsService;
import io.khadijah.smartcoursehub.service.SiteContentService;
import io.khadijah.smartcoursehub.service.UsersService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Tuition charges follow enrollments: credit hours × the current rate, voided on drop. */
@Transactional
class BillingChargesTest extends FeatureTestBase {
    @Autowired TuitionChargeRepository charges;
    @Autowired PaymentRepository payments;
    @Autowired EnrollmentsRepository enrollments;
    @Autowired BillingService billing;
    @Autowired SiteContentService content;
    @Autowired SectionsService sectionsService;
    @Autowired UsersService usersService;

    Users instructor;
    Courses course;
    Sections section;

    @BeforeEach
    void data() {
        instructor = user("bc-ins", "INSTRUCTOR");
        course = course("BC1", 3);
        section = section(course, instructor, 5);
    }

    private List<TuitionCharge> chargesOf(Users s) {
        return charges.findByStudentIdOrderByCreatedAtAscIdAsc(s.getId());
    }

    @Test @DisplayName("enrolling creates an unpaid 4500 EGP charge (3 h x 1500) with 2 free lectures")
    void enrollCreatesUnpaidChargeAtRateTimesHours() throws Exception {
        Users s = user("bc-s", "STUDENT");
        long enrollmentId = enroll(s, section);
        List<TuitionCharge> list = chargesOf(s);
        assertThat(list).hasSize(1);
        TuitionCharge c = list.get(0);
        assertThat(c.getAmount()).isEqualByComparingTo("4500.00");
        assertThat(c.getRatePerCreditHour()).isEqualByComparingTo("1500");
        assertThat(c.getCreditHours()).isEqualTo(3);
        assertThat(c.getCurrency()).isEqualTo("EGP");
        assertThat(c.getEnrollmentId()).isEqualTo(enrollmentId);
        assertThat(c.getSectionId()).isEqualTo(section.getId());
        assertThat(c.getCourseId()).isEqualTo(course.getId());
        assertThat(c.getStatus()).isEqualTo(ChargeStatus.ACTIVE);
        assertThat(c.getPaymentState()).isEqualTo(PaymentState.UNPAID);
        assertThat(c.getFreeLecturesRemaining()).isEqualTo(2);
        assertThat(c.getAccess()).isEqualTo(CourseAccess.OPEN);
        assertThat(billing.balance(s.getId())).isEqualByComparingTo("4500.00");
    }

    @Test @DisplayName("dropping voids the charge")
    void dropVoidsCharge() throws Exception {
        Users s = user("bc-s", "STUDENT");
        long e = enroll(s, section);
        doPost("/api/student/enrollments/" + e + "/drop", s, null).andExpect(status().isOk());
        assertThat(chargesOf(s)).singleElement().satisfies(c -> {
            assertThat(c.getStatus()).isEqualTo(ChargeStatus.VOID);
            assertThat(c.getVoidedAt()).isNotNull();
        });
        assertThat(billing.balance(s.getId())).isEqualByComparingTo("0");
    }

    @Test @DisplayName("re-enrolling after a drop creates a new active charge")
    void reEnrollAfterDropCreatesNewActiveCharge() throws Exception {
        Users s = user("bc-s", "STUDENT");
        long e = enroll(s, section);
        doPost("/api/student/enrollments/" + e + "/drop", s, null).andExpect(status().isOk());
        enroll(s, section);
        List<TuitionCharge> list = chargesOf(s);
        assertThat(list).hasSize(2);
        assertThat(list).filteredOn(c -> c.getStatus() == ChargeStatus.ACTIVE).hasSize(1);
    }

    @Test @DisplayName("a student promoted from the waiting list is charged")
    void promotionCreatesCharge() throws Exception {
        Sections one = section(course("BC2", 4), instructor, 1);
        Users holder = user("bc-holder", "STUDENT"), waiting = user("bc-waiting", "STUDENT");
        long e = enroll(holder, one);
        doPost("/api/student/waitlist", waiting, Map.of("sectionId", one.getId())).andExpect(status().isOk());
        doPost("/api/student/enrollments/" + e + "/drop", holder, null).andExpect(status().isOk());
        assertThat(chargesOf(waiting)).singleElement().satisfies(c -> {
            assertThat(c.getAmount()).isEqualByComparingTo("6000.00");
            assertThat(c.getStatus()).isEqualTo(ChargeStatus.ACTIVE);
        });
    }

    @Test @DisplayName("changing the rate never changes existing charges")
    void rateChangeDoesNotAlterOldCharges() throws Exception {
        Users a = user("bc-a", "STUDENT"), b = user("bc-b", "STUDENT");
        enroll(a, section);
        content.put("billing.ratePerCreditHour", "2000");
        enroll(b, section);
        assertThat(chargesOf(a).get(0).getAmount()).isEqualByComparingTo("4500.00");
        assertThat(chargesOf(b).get(0).getAmount()).isEqualByComparingTo("6000.00");
    }

    @Test @DisplayName("deleting a section voids its charges")
    void sectionDeleteVoidsCharges() throws Exception {
        Users s = user("bc-s", "STUDENT");
        enroll(s, section);
        sectionsService.delete(section.getId());
        assertThat(chargesOf(s)).singleElement().satisfies(c -> assertThat(c.getStatus()).isEqualTo(ChargeStatus.VOID));
    }

    @Test @DisplayName("a student with billing records cannot be deleted, only disabled")
    void deleteUserWithBillingRefused() throws Exception {
        Users s = user("bc-s", "STUDENT");
        enroll(s, section);
        assertThatThrownBy(() -> usersService.delete(s.getId())).isInstanceOf(IllegalStateException.class)
                .hasMessage("This student has billing records; disable the account instead");
    }

    @Test @DisplayName("a new charge covered by existing credit is paid at once")
    void chargeCoveredByCreditIsPaidImmediately() throws Exception {
        Users s = user("bc-s", "STUDENT");
        payments.save(Payment.builder().studentId(s.getId()).amount(new BigDecimal("4500.00")).currency("EGP")
                .status(PaymentStatus.SUCCEEDED).cardBrand("Visa").cardLast4("4242").cardholderName("Test")
                .createdAt(LocalDateTime.now()).build());
        enroll(s, section);
        assertThat(chargesOf(s)).singleElement().satisfies(c -> {
            assertThat(c.getPaymentState()).isEqualTo(PaymentState.PAID);
            assertThat(c.getAccess()).isEqualTo(CourseAccess.OPEN);
            assertThat(c.getPaidAt()).isNotNull();
        });
    }

    @Test @DisplayName("dropping a paid course whose credit covers the rest settles the remaining charges")
    void dropLeavingNothingOwedSettlesRemainingCharges() throws Exception {
        Users s = user("bc-s", "STUDENT");
        payments.save(Payment.builder().studentId(s.getId()).amount(new BigDecimal("4500.00")).currency("EGP")
                .status(PaymentStatus.SUCCEEDED).cardBrand("Visa").cardLast4("4242").cardholderName("Test")
                .createdAt(LocalDateTime.now()).build());
        long paidEnrollment = enroll(s, section);
        Sections other = section(course("BC2", 3), instructor, 5);
        enroll(s, other);
        assertThat(chargesOf(s)).filteredOn(c -> c.getSectionId().equals(other.getId())).singleElement()
                .satisfies(c -> assertThat(c.getPaymentState()).isEqualTo(PaymentState.UNPAID));
        charges.findByStudentIdOrderByCreatedAtAscIdAsc(s.getId()).stream()
                .filter(c -> c.getSectionId().equals(other.getId()))
                .forEach(c -> { c.setFreeLecturesRemaining(0); c.setAccess(CourseAccess.CLOSED); charges.save(c); });

        doPost("/api/student/enrollments/" + paidEnrollment + "/drop", s, null).andExpect(status().isOk());

        assertThat(chargesOf(s)).filteredOn(c -> c.getStatus() == ChargeStatus.ACTIVE).singleElement().satisfies(c -> {
            assertThat(c.getSectionId()).isEqualTo(other.getId());
            assertThat(c.getPaymentState()).isEqualTo(PaymentState.PAID);
            assertThat(c.getAccess()).isEqualTo(CourseAccess.OPEN);
        });
    }

    @Test @DisplayName("the backfill charges existing enrollments once and never duplicates")
    void backfillRunsOnceWithoutDuplicates() {
        Users s = user("bc-s", "STUDENT");
        enrollments.save(Enrollments.builder().studentId(s.getId()).sectionId(section.getId()).status("ENROLLED").build());
        assertThat(chargesOf(s)).isEmpty();
        assertThat(billing.backfillExistingEnrollments()).isGreaterThanOrEqualTo(1);
        assertThat(chargesOf(s)).hasSize(1);
        assertThat(billing.backfillExistingEnrollments()).isZero();
        assertThat(chargesOf(s)).hasSize(1);
    }
}
