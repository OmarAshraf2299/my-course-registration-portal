package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** A course closed for non-payment hides its content and cannot be marked present. */
@Transactional
class CourseClosedEnforcementTest extends FeatureTestBase {
    @Autowired TuitionChargeRepository charges;
    @Autowired AssignmentsRepository assignments;
    @Autowired SubmissionsRepository submissions;
    @Autowired ClassSessionRepository sessionsRepo;
    @Autowired AttendanceRepository attendance;

    Users instructor, student, other;
    Courses closedCourse, openCourse;
    Sections closed, open;
    ClassSession closedSession, openSession;

    @BeforeEach
    void data() throws Exception {
        instructor = user("ce-ins", "INSTRUCTOR");
        student = user("ce-s", "STUDENT");
        other = user("ce-other", "STUDENT");
        closedCourse = course("CEC", 3);
        openCourse = course("CEO", 3);
        closed = section(closedCourse, instructor, 10);
        open = section(openCourse, instructor, 10);
        enroll(student, closed);
        enroll(student, open);
        enroll(other, closed);
        for (Sections s : List.of(closed, open)) {
            Assignments a = assignments.save(Assignments.builder().sectionId(s.getId()).title("HW " + s.getId()).totalMarks(10).build());
            submissions.save(Submissions.builder().assignmentId(a.getId()).studentId(student.getId()).obtainedMarks(7).build());
        }
        closedSession = session(closed, LocalDate.now().plusDays(1));
        openSession = session(open, LocalDate.now().plusDays(1));
        attendance.save(Attendance.builder().session(openSession).student(student).status(AttendanceStatus.PRESENT).build());
        attendance.save(Attendance.builder().session(closedSession).student(student).status(AttendanceStatus.PRESENT).build());
        close(student, closed);
    }

    private ClassSession session(Sections s, LocalDate d) {
        return sessionsRepo.save(ClassSession.builder().section(s).sessionDate(d).startTime(LocalTime.of(9, 0))
                .durationMinutes(90).createdByTeacher(instructor).build());
    }

    private void close(Users s, Sections sec) {
        charges.findByStudentIdOrderByCreatedAtAscIdAsc(s.getId()).stream().filter(c -> c.getSectionId().equals(sec.getId()))
                .forEach(c -> { c.setFreeLecturesRemaining(0); c.setAccess(CourseAccess.CLOSED); charges.save(c); });
    }

    @Test @DisplayName("a closed course is left out of grades, assignments, attendance and progress; the open one stays")
    void closedCourseHiddenFromGradesAssignmentsAttendanceAndProgress() throws Exception {
        doGet("/api/student/grades", student).andExpect(jsonPath("$.data[*].courseCode", contains(openCourse.getCode())));
        doGet("/api/student/assignments", student).andExpect(jsonPath("$.data[*].sectionId", contains(open.getId().intValue())));
        doGet("/api/student/attendance", student).andExpect(jsonPath("$.data[*].sectionId", contains(open.getId().intValue())));
        doGet("/api/student/attendance/summary", student)
                .andExpect(jsonPath("$.data[*].sectionId", contains(open.getId().intValue())));
        doGet("/api/student/academic-progress", student)
                .andExpect(jsonPath("$.data.courseGrades[*].sectionId", not(hasItem(closed.getId().intValue()))));
        doGet("/api/student/attendance?sectionId=" + closed.getId(), student).andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.message").value("This course is closed until you pay"));
    }

    @Test @DisplayName("marking a closed student is refused and names the student")
    void markingClosedStudentIsRefused() throws Exception {
        doPost("/api/sessions/" + closedSession.getId() + "/attendance", instructor,
                List.of(Map.of("studentId", student.getId(), "status", "PRESENT")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("ce-s: This course is closed until you pay"));
    }

    @Test @DisplayName("marking the other students still works")
    void markingOthersStillWorks() throws Exception {
        doPost("/api/sessions/" + closedSession.getId() + "/attendance", instructor,
                List.of(Map.of("studentId", other.getId(), "status", "PRESENT"))).andExpect(status().isOk());
    }

    @Test @DisplayName("enrollments carry payment state, access and lectures left, for the student and the instructor sheet")
    void enrollmentsCarryPaymentFields() throws Exception {
        doGet("/api/student/enrollments", student)
                .andExpect(jsonPath("$.data[?(@.sectionId == " + closed.getId() + ")].access").value(contains("CLOSED")))
                .andExpect(jsonPath("$.data[?(@.sectionId == " + closed.getId() + ")].paymentState").value(contains("UNPAID")))
                .andExpect(jsonPath("$.data[?(@.sectionId == " + closed.getId() + ")].freeLecturesRemaining").value(contains(0)))
                .andExpect(jsonPath("$.data[?(@.sectionId == " + open.getId() + ")].access").value(contains("OPEN")));
        doGet("/api/instructor/sections/" + closed.getId() + "/students", instructor)
                .andExpect(jsonPath("$.data[?(@.studentId == " + student.getId() + ")].access").value(contains("CLOSED")))
                .andExpect(jsonPath("$.data[?(@.studentId == " + other.getId() + ")].access").value(contains("OPEN")));
    }

    @Test @DisplayName("a student who has paid sees everything")
    void paidStudentSeesEverything() throws Exception {
        charges.findByStudentIdOrderByCreatedAtAscIdAsc(student.getId()).forEach(c -> {
            c.setPaymentState(PaymentState.PAID); c.setAccess(CourseAccess.OPEN); charges.save(c);
        });
        doGet("/api/student/grades", student).andExpect(jsonPath("$.data.length()").value(2));
        doGet("/api/student/assignments", student).andExpect(jsonPath("$.data.length()").value(2));
        doGet("/api/student/attendance/summary", student).andExpect(jsonPath("$.data.length()").value(2));
    }
}
