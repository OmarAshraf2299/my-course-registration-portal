package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.dto.AttendanceRecordDTO;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.AttendanceRepository;
import io.khadijah.smartcoursehub.repository.ClassSessionRepository;
import io.khadijah.smartcoursehub.repository.NotificationRepository;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import io.khadijah.smartcoursehub.service.AttendanceService;
import io.khadijah.smartcoursehub.service.GraceService;
import io.khadijah.smartcoursehub.service.PaymentService;
import io.khadijah.smartcoursehub.vo.PayVO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

/** The 2-lecture grace period. Not @Transactional: the warnings are sent after commit. */
class GracePeriodTest extends FeatureTestBase {
    @Autowired TuitionChargeRepository charges;
    @Autowired ClassSessionRepository sessionsRepo;
    @Autowired AttendanceRepository attendance;
    @Autowired NotificationRepository notifications;
    @Autowired GraceService grace;
    @Autowired AttendanceService attendanceService;
    @Autowired PaymentService paymentService;
    @Autowired PlatformTransactionManager txManager;

    Users instructor, student;
    Courses course;
    Sections section;

    @BeforeEach
    void data() throws Exception {
        instructor = user("gp-ins", "INSTRUCTOR");
        student = user("gp-s", "STUDENT");
        course = course("GP1", 3);
        section = section(course, instructor, 10);
        enroll(student, section);
        // The charge was created "10 days ago", so lectures held since then count.
        TuitionCharge c = charge();
        c.setCreatedAt(LocalDateTime.now().minusDays(10));
        charges.save(c);
    }

    private TuitionCharge charge() {
        return charges.findByStudentIdOrderByCreatedAtAscIdAsc(student.getId()).get(0);
    }

    private ClassSession session(LocalDateTime start) {
        return sessionsRepo.save(ClassSession.builder().section(section).sessionDate(start.toLocalDate())
                .startTime(start.toLocalTime().withNano(0)).durationMinutes(90).createdByTeacher(instructor).build());
    }

    private long count(NotificationType type) {
        return notifications.countByUserIdAndType(student.getId(), type);
    }

    @Test @DisplayName("a new charge has 2 free lectures")
    void newChargeHasTwoRemaining() {
        grace.refreshStudent(student.getId());
        assertThat(charge().getFreeLecturesRemaining()).isEqualTo(2);
        assertThat(charge().getAccess()).isEqualTo(CourseAccess.OPEN);
    }

    @Test @DisplayName("one held lecture leaves 1 and warns exactly once")
    void oneHeldSessionLeavesOneAndWarnsOnce() throws Exception {
        session(LocalDateTime.now().minusDays(3));
        grace.refreshStudent(student.getId());
        grace.refreshStudent(student.getId());
        assertThat(charge().getFreeLecturesRemaining()).isEqualTo(1);
        assertThat(charge().getAccess()).isEqualTo(CourseAccess.OPEN);
        assertThat(count(NotificationType.GRACE_WARNING)).isEqualTo(1);
        doGet("/api/notifications", student).andExpect(jsonPath("$.data.items[0].message")
                        .value(course.getCode() + ": 1 free lecture remaining. Pay your fees or this course will be closed."))
                .andExpect(jsonPath("$.data.items[0].link").value("/student/payments"));
    }

    @Test @DisplayName("the second held lecture closes the course and notifies once")
    void secondHeldSessionClosesAndNotifiesOnce() throws Exception {
        session(LocalDateTime.now().minusDays(5));
        grace.refreshSection(section.getId());
        session(LocalDateTime.now().minusDays(2));
        grace.refreshSection(section.getId());
        grace.refreshSection(section.getId());
        assertThat(charge().getFreeLecturesRemaining()).isZero();
        assertThat(charge().getAccess()).isEqualTo(CourseAccess.CLOSED);
        assertThat(count(NotificationType.GRACE_WARNING)).isEqualTo(1);
        assertThat(count(NotificationType.COURSE_CLOSED)).isEqualTo(1);
        doGet("/api/notifications", student).andExpect(jsonPath("$.data.items[0].message")
                .value(course.getCode() + " is closed until you pay."));
    }

    @Test @DisplayName("a lecture counts even when the student was absent")
    void absentStudentStillUsesGrace() throws Exception {
        ClassSession s = session(LocalDateTime.now().minusDays(1));
        attendanceService.markAttendance(s.getId(), List.of(record(student, "ABSENT")), instructor.getId());
        assertThat(charge().getFreeLecturesRemaining()).isEqualTo(1);
    }

    @Test @DisplayName("lectures before the charge was created do not count")
    void sessionBeforeChargeDoesNotCount() {
        session(LocalDateTime.now().minusDays(20));
        grace.refreshStudent(student.getId());
        assertThat(charge().getFreeLecturesRemaining()).isEqualTo(2);
    }

    @Test @DisplayName("a future lecture counts only once attendance is saved for it")
    void futureSessionDoesNotCountUntilAttendanceSaved() throws Exception {
        ClassSession s = session(LocalDateTime.now().plusDays(2));
        grace.refreshStudent(student.getId());
        assertThat(charge().getFreeLecturesRemaining()).isEqualTo(2);
        attendanceService.markAttendance(s.getId(), List.of(record(student, "PRESENT")), instructor.getId());
        assertThat(charge().getFreeLecturesRemaining()).isEqualTo(1);
    }

    @Test @DisplayName("a paid course never closes")
    void paidChargeNeverCloses() throws Exception {
        paymentService.pay(student.getId(), card(new BigDecimal("4500.00")));
        session(LocalDateTime.now().minusDays(4));
        session(LocalDateTime.now().minusDays(2));
        grace.refreshStudent(student.getId());
        assertThat(charge().getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(charge().getAccess()).isEqualTo(CourseAccess.OPEN);
        assertThat(count(NotificationType.COURSE_CLOSED)).isZero();
    }

    @Test @DisplayName("a refresh holding an old copy of the charge cannot undo a payment committed meanwhile")
    void refreshWithStaleCopyDoesNotUndoPayment() {
        session(LocalDateTime.now().minusDays(3));
        Long id = charge().getId();
        TransactionTemplate outer = new TransactionTemplate(txManager);
        TransactionTemplate other = new TransactionTemplate(txManager);
        other.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        outer.executeWithoutResult(t -> {
            charges.findBySectionIdAndStatus(section.getId(), ChargeStatus.ACTIVE); // old copy: UNPAID
            other.executeWithoutResult(u -> {
                TuitionCharge c = charges.findById(id).orElseThrow();
                c.setPaymentState(PaymentState.PAID);
                c.setPaidAt(LocalDateTime.now());
                charges.save(c);
            });
            grace.refreshSection(section.getId());
        });
        assertThat(charge().getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(charge().getPaidAt()).isNotNull();
        assertThat(count(NotificationType.GRACE_WARNING)).isZero();
    }

    @Test @DisplayName("paying reopens a closed course")
    void payingReopensClosedCourse() throws Exception {
        session(LocalDateTime.now().minusDays(4));
        session(LocalDateTime.now().minusDays(2));
        grace.refreshStudent(student.getId());
        assertThat(charge().getAccess()).isEqualTo(CourseAccess.CLOSED);
        paymentService.pay(student.getId(), card(new BigDecimal("4500.00")));
        assertThat(charge().getAccess()).isEqualTo(CourseAccess.OPEN);
        assertThat(charge().getPaymentState()).isEqualTo(PaymentState.PAID);
    }

    @Test @DisplayName("reading the statement refreshes the counter")
    void statementRefreshesCounter() throws Exception {
        session(LocalDateTime.now().minusDays(3));
        doGet("/api/student/billing", student).andExpect(jsonPath("$.data.charges[0].freeLecturesRemaining").value(1));
    }

    private static AttendanceRecordDTO record(Users s, String status) {
        AttendanceRecordDTO r = new AttendanceRecordDTO();
        r.setStudentId(s.getId());
        r.setStatus(status);
        return r;
    }

    private static PayVO card(BigDecimal amount) {
        PayVO vo = new PayVO();
        vo.setCardholderName("Grace Test");
        vo.setCardNumber("4242424242424242");
        vo.setExpiry(YearMonth.now().plusYears(1).format(DateTimeFormatter.ofPattern("MM/yy")));
        vo.setCvc("123");
        vo.setExpectedAmount(amount);
        return vo;
    }
}
