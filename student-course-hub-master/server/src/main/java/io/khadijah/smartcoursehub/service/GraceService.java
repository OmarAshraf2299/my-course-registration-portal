package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.AttendanceRepository;
import io.khadijah.smartcoursehub.repository.ClassSessionRepository;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * The 2-lecture grace period. Every lecture held for a section after a student's charge was
 * created uses up one free lecture, whether or not the student attended. A lecture counts as
 * held once its start time has passed, or as soon as attendance is saved for it. When the
 * count reaches 0 and the charge is still unpaid, the course closes for that student.
 * Each notification is sent once, on the change that triggers it.
 */
@Service
public class GraceService {
    public static final String CLOSED_MESSAGE = CourseClosedException.MESSAGE;

    private final TuitionChargeRepository charges;
    private final ClassSessionRepository sessions;
    private final AttendanceRepository attendance;
    private final CoursesRepository courses;
    private final NotificationService notifications;

    @PersistenceContext
    private EntityManager em;

    public GraceService(TuitionChargeRepository charges, ClassSessionRepository sessions, AttendanceRepository attendance,
                        CoursesRepository courses, NotificationService notifications) {
        this.charges = charges;
        this.sessions = sessions;
        this.attendance = attendance;
        this.courses = courses;
        this.notifications = notifications;
    }

    @Transactional
    public void refreshSection(Long sectionId) {
        List<TuitionCharge> list = charges.findBySectionIdAndStatus(sectionId, ChargeStatus.ACTIVE);
        if (list.isEmpty()) return;
        HeldSessions held = heldSessions(sectionId);
        list.forEach(c -> refresh(c.getId(), held));
    }

    @Transactional
    public void refreshStudent(Long studentId) {
        for (TuitionCharge c : charges.findByStudentIdAndStatus(studentId, ChargeStatus.ACTIVE)) {
            if (c.getPaymentState() == PaymentState.UNPAID) refresh(c.getId(), heldSessions(c.getSectionId()));
        }
    }

    @Transactional
    public void refreshCharge(TuitionCharge c) {
        refresh(c.getId(), heldSessions(c.getSectionId()));
    }

    /** Safety net for lectures whose start time passes without anyone saving attendance. */
    @Scheduled(fixedDelayString = "${billing.grace.refresh-ms:300000}", initialDelay = 60000)
    @Transactional
    public void refreshAll() {
        charges.findByStatusAndPaymentState(ChargeStatus.ACTIVE, PaymentState.UNPAID).stream()
                .map(TuitionCharge::getSectionId).distinct().forEach(this::refreshSection);
    }

    private record HeldSessions(List<ClassSession> all, Set<Long> withAttendance) {}

    private HeldSessions heldSessions(Long sectionId) {
        return new HeldSessions(sessions.findBySectionId(sectionId), attendance.findSessionIdsWithAttendance(sectionId));
    }

    private void refresh(Long chargeId, HeldSessions held) {
        // Lock the row and re-read it: a copy loaded earlier in this transaction may be out of date
        // (for example a payment committed meanwhile), and saving it would undo that change.
        TuitionCharge c = charges.findById(chargeId).orElse(null);
        if (c != null) em.refresh(c, LockModeType.PESSIMISTIC_WRITE);
        if (c == null || c.getStatus() != ChargeStatus.ACTIVE || c.getPaymentState() != PaymentState.UNPAID) return;
        LocalDateTime now = LocalDateTime.now();
        long count = held.all().stream().filter(s -> {
            LocalDateTime start = LocalDateTime.of(s.getSessionDate(), s.getStartTime());
            return start.isAfter(c.getCreatedAt()) && (!start.isAfter(now) || held.withAttendance().contains(s.getId()));
        }).count();
        int remaining = (int) Math.max(0, BillingService.FREE_LECTURES - count);
        int before = c.getFreeLecturesRemaining();
        if (remaining >= before) return;
        c.setFreeLecturesRemaining(remaining);
        String code = courses.findById(c.getCourseId()).map(Courses::getCode).orElse("Your course");
        if (remaining == 0) {
            c.setAccess(CourseAccess.CLOSED);
            notifications.notifyAfterCommit(c.getStudentId(), NotificationType.COURSE_CLOSED, "Course closed",
                    code + " is closed until you pay.", "/student/payments");
        } else if (remaining == 1) {
            notifications.notifyAfterCommit(c.getStudentId(), NotificationType.GRACE_WARNING, "1 free lecture left",
                    code + ": 1 free lecture remaining. Pay your fees or this course will be closed.", "/student/payments");
        }
        charges.save(c);
    }
}
