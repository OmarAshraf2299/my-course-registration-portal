package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.AssignmentsRepository;
import io.khadijah.smartcoursehub.repository.NotificationRepository;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import io.khadijah.smartcoursehub.service.WaitlistService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Notifications sent by existing actions: waiting-list promotion and grading. Not @Transactional. */
class NotificationHooksTest extends FeatureTestBase {
    @Autowired NotificationRepository notifications;
    @Autowired AssignmentsRepository assignments;
    @Autowired TuitionChargeRepository charges;
    @MockitoSpyBean WaitlistService waitlistService;

    @AfterEach
    void resetSpy() {
        reset(waitlistService);
    }

    @Test @DisplayName("a drop that promotes a waiting student notifies that student once")
    void dropPromotesAndNotifiesPromotedStudent() throws Exception {
        Users instructor = user("nh-ins", "INSTRUCTOR");
        Courses c = course("NH1", 3);
        Sections s = section(c, instructor, 1);
        Users holder = user("nh-holder", "STUDENT"), waiting = user("nh-waiting", "STUDENT");
        long holderEnrollment = enroll(holder, s);
        doPost("/api/student/waitlist", waiting, Map.of("sectionId", s.getId())).andExpect(status().isOk());

        doPost("/api/student/enrollments/" + holderEnrollment + "/drop", holder, null).andExpect(status().isOk());

        assertThat(notifications.countByUserIdAndType(waiting.getId(), NotificationType.WAITLIST_PROMOTED)).isEqualTo(1);
        assertThat(notifications.countByUserIdAndType(holder.getId(), NotificationType.WAITLIST_PROMOTED)).isZero();
        doGet("/api/notifications", waiting)
                .andExpect(jsonPath("$.data.items[0].title").value("Enrolled from the waiting list"))
                .andExpect(jsonPath("$.data.items[0].message")
                        .value("A seat opened in " + c.getCode() + " and you were enrolled automatically."))
                .andExpect(jsonPath("$.data.items[0].link").value("/student/enrollments"));
    }

    @Test @DisplayName("a promotion that rolls back sends nothing")
    void rolledBackPromotionSendsNothing() throws Exception {
        Users instructor = user("nh-ins", "INSTRUCTOR");
        Sections s = section(course("NH2", 3), instructor, 1);
        Users holder = user("nh-holder", "STUDENT"), waiting = user("nh-waiting", "STUDENT");
        long holderEnrollment = enroll(holder, s);
        doPost("/api/student/waitlist", waiting, Map.of("sectionId", s.getId())).andExpect(status().isOk());
        doAnswer(inv -> {
            inv.callRealMethod();
            throw new IllegalStateException("Simulated failure after promotion");
        }).when(waitlistService).promoteWaiting(anyLong());

        doPost("/api/student/enrollments/" + holderEnrollment + "/drop", holder, null).andExpect(status().isBadRequest());

        assertThat(notifications.countByUserIdAndType(waiting.getId(), NotificationType.WAITLIST_PROMOTED)).isZero();
    }

    @Test @DisplayName("only new or changed marks notify; unchanged and empty marks do not")
    void gradeNewOrChangedNotifies_unchangedAndEmptyDoNot() throws Exception {
        Users instructor = user("nh-ins", "INSTRUCTOR");
        Courses c = course("NH3", 3);
        Sections s = section(c, instructor, 5);
        Users a = user("nh-a", "STUDENT"), b = user("nh-b", "STUDENT");
        enroll(a, s); enroll(b, s);
        Assignments hw = assignments.save(Assignments.builder().sectionId(s.getId()).title("Homework 1").totalMarks(10).build());

        grade(instructor, hw, a.getId(), 8, b.getId(), null);
        grade(instructor, hw, a.getId(), 8, b.getId(), 5);
        grade(instructor, hw, a.getId(), 9, null, null);

        assertThat(notifications.countByUserIdAndType(a.getId(), NotificationType.GRADE_POSTED)).isEqualTo(2);
        assertThat(notifications.countByUserIdAndType(b.getId(), NotificationType.GRADE_POSTED)).isEqualTo(1);
        doGet("/api/notifications", a).andExpect(jsonPath("$.data.items[0].title").value("New grade posted"))
                .andExpect(jsonPath("$.data.items[0].message").value(c.getCode() + " – Homework 1: 9/10"))
                .andExpect(jsonPath("$.data.items[0].link").value("/student/grades"));
    }

    @Test @DisplayName("a grade in a course closed for non-payment is announced without the mark")
    void closedCourseGradeNotificationHidesMark() throws Exception {
        Users instructor = user("nh-ins", "INSTRUCTOR");
        Courses c = course("NH4", 3);
        Sections s = section(c, instructor, 5);
        Users a = user("nh-a", "STUDENT");
        enroll(a, s);
        charges.findByStudentIdOrderByCreatedAtAscIdAsc(a.getId())
                .forEach(ch -> { ch.setFreeLecturesRemaining(0); ch.setAccess(CourseAccess.CLOSED); charges.save(ch); });
        Assignments hw = assignments.save(Assignments.builder().sectionId(s.getId()).title("Homework 1").totalMarks(10).build());

        grade(instructor, hw, a.getId(), 8, null, null);

        doGet("/api/notifications", a).andExpect(jsonPath("$.data.items[0].title").value("New grade posted"))
                .andExpect(jsonPath("$.data.items[0].message")
                        .value(c.getCode() + " – Homework 1: a new grade is ready. Pay your fees to see it."))
                .andExpect(jsonPath("$.data.items[0].link").value("/student/payments"));
    }

    private void grade(Users instructor, Assignments hw, Long s1, Integer m1, Long s2, Integer m2) throws Exception {
        List<Map<String, Object>> grades = new ArrayList<>();
        grades.add(record(s1, m1));
        if (s2 != null) grades.add(record(s2, m2));
        doPost("/api/instructor/grades", instructor, Map.of("assignmentId", hw.getId(), "grades", grades))
                .andExpect(status().isOk());
    }

    private static Map<String, Object> record(Long studentId, Integer marks) {
        Map<String, Object> m = new HashMap<>();
        m.put("studentId", studentId);
        m.put("obtainedMarks", marks);
        return m;
    }
}
