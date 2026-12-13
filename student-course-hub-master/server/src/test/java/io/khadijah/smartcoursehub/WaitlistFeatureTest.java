package io.khadijah.smartcoursehub;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.khadijah.smartcoursehub.config.DataInitializer;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** M5 / MR-07: waiting-list feature tests, one or more per acceptance criterion WL-01..WL-12. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class WaitlistFeatureTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UsersRepository users;
    @Autowired CoursesRepository courses;
    @Autowired SectionsRepository sections;
    @Autowired EnrollmentsRepository enrollments;
    @Autowired WaitlistRepository waitlist;
    @Autowired PasswordEncoder encoder;
    @MockitoBean DataInitializer initializer;

    Courses course;
    Users instructor;
    Sections full;      // capacity 1, filled in setUp
    Sections other;     // second section of the same course, capacity 1, filled in setUp
    Sections open;      // capacity 3, empty
    String holder;      // student holding the only seat in "full"
    long holderEnrollment;

    @BeforeEach
    void data() throws Exception {
        course = courses.save(Courses.builder().code("WL-101").title("Waiting List Course").creditHours(3).build());
        instructor = users.save(Users.builder().name("WL Instructor").email("wl-instructor@example.test")
                .password(encoder.encode("synthetic-test-password")).role("INSTRUCTOR").enabled(true).build());
        full = section(course, 1);
        other = section(course, 1);
        Courses course2 = courses.save(Courses.builder().code("WL-202").title("Open Course").creditHours(3).build());
        open = section(course2, 3);
        holder = student("wl-holder@example.test");
        holderEnrollment = enrollId(holder, full.getId());
        enrollId(student("wl-other-holder@example.test"), other.getId());
    }

    @Test @DisplayName("WL-01 a student can join a full section and sees position 1")
    void wl01JoinFullSection() throws Exception {
        String s = student("wl-a@example.test");
        join(s, full.getId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("You joined the waiting list. Your position is 1."))
                .andExpect(jsonPath("$.data.status").value("WAITING"))
                .andExpect(jsonPath("$.data.position").value(1))
                .andExpect(jsonPath("$.data.courseCode").value("WL-101"));
        join(student("wl-b@example.test"), full.getId()).andExpect(jsonPath("$.data.position").value(2));
    }

    @Test @DisplayName("WL-02 a section with free seats cannot be waited for; normal enrollment still works")
    void wl02OpenSectionUsesNormalEnrollment() throws Exception {
        String s = student("wl-a@example.test");
        join(s, open.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Seats are still available in this section. Please enroll directly."));
        enroll(s, open.getId()).andExpect(status().isOk());
        assertThat(waitlist.count()).isZero();
    }

    @Test @DisplayName("WL-03 a duplicate join is rejected and does not create a second entry")
    void wl03DuplicateJoin() throws Exception {
        String s = student("wl-a@example.test");
        join(s, full.getId()).andExpect(status().isOk());
        join(s, full.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You are already on the waiting list for this section."));
        assertThat(waitlist.countBySectionIdAndStatus(full.getId(), WaitlistStatus.WAITING)).isEqualTo(1);
    }

    @Test @DisplayName("WL-04 invalid, unauthorized and already-enrolled requests are rejected")
    void wl04InvalidRequests() throws Exception {
        String s = student("wl-a@example.test");
        join(s, 999999L).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Section not found: 999999"));
        mvc.perform(post("/api/student/waitlist").header("Authorization", "Bearer " + s)
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.sectionId").value("Section ID is required"));
        // the seat holder is already enrolled in this course (same or other section)
        join(holder, full.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You are already enrolled in a section for this course."));
        join(holder, other.getId()).andExpect(status().isBadRequest());
        // wrong roles and anonymous users
        mvc.perform(post("/api/student/waitlist").contentType(MediaType.APPLICATION_JSON)
                .content("{\"sectionId\":" + full.getId() + "}")).andExpect(status().isForbidden());
        String inst = login("wl-instructor@example.test");
        join(inst, full.getId()).andExpect(status().isForbidden());
        users.save(Users.builder().name("WL Admin").email("wl-admin@example.test")
                .password(encoder.encode("synthetic-test-password")).role("ADMIN").enabled(true).build());
        String admin = login("wl-admin@example.test");
        join(admin, full.getId()).andExpect(status().isForbidden());
        mvc.perform(post("/api/student/enrollments").header("Authorization", "Bearer " + admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"sectionId\":" + open.getId() + "}"))
                .andExpect(status().isForbidden());
        // a deactivated student whose token is still valid cannot join
        Users off = users.save(Users.builder().name("Off").email("wl-off@example.test")
                .password(encoder.encode("synthetic-test-password")).role("STUDENT").enabled(true).build());
        String offToken = login("wl-off@example.test");
        off.setEnabled(false);
        users.save(off);
        // M6 / BUG-05: the token of a deactivated account is now refused for every request (401);
        // in M5 this was a 400 from the waiting-list check, which remains as a second safeguard.
        join(offToken, full.getId()).andExpect(status().isUnauthorized());
        // cancelling: unknown entry, someone else's entry
        cancel(s, 999999L).andExpect(status().isNotFound());
        long entry = entryId(join(s, full.getId()));
        cancel(student("wl-b@example.test"), entry).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This waiting-list entry does not belong to you"));
        assertThat(waitlist.findById(entry).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.WAITING);
    }

    @Test @DisplayName("WL-05 a student sees only their own entries, with position and status")
    void wl05OwnStatusOnly() throws Exception {
        String a = student("wl-a@example.test");
        String b = student("wl-b@example.test");
        join(a, full.getId());
        join(b, full.getId());
        mvc.perform(get("/api/student/waitlist").header("Authorization", "Bearer " + b))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].position").value(2))
                .andExpect(jsonPath("$.data[0].waitingCount").value(2))
                .andExpect(jsonPath("$.data[0].studentEmail").value("wl-b@example.test"));
    }

    @Test @DisplayName("WL-06 on withdrawal the earliest waiting student is enrolled and the queue moves up")
    void wl06PromotionOnWithdrawal() throws Exception {
        String a = student("wl-a@example.test");
        String b = student("wl-b@example.test");
        long ea = entryId(join(a, full.getId()));
        join(b, full.getId());
        drop(holder, holderEnrollment).andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Course dropped successfully"));

        WaitlistEntry promoted = waitlist.findById(ea).orElseThrow();
        assertThat(promoted.getStatus()).isEqualTo(WaitlistStatus.PROMOTED);
        assertThat(promoted.getStatusNote()).isEqualTo("A seat opened and you were enrolled automatically.");
        assertThat(enrollments.findByStudentIdAndSectionId(userId("wl-a@example.test"), full.getId()).orElseThrow()
                .getStatus()).isEqualTo("ENROLLED");
        assertThat(enrollments.countEnrolledBySection(full.getId())).isEqualTo(1);
        mvc.perform(get("/api/student/waitlist").header("Authorization", "Bearer " + b))
                .andExpect(jsonPath("$.data[0].position").value(1));
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + a))
                .andExpect(jsonPath("$.data[0].courseCode").value("WL-101"));
    }

    @Test @DisplayName("WL-07 an ineligible entry is skipped with a reason and does not block the next student")
    void wl07IneligibleSkipped() throws Exception {
        String a = student("wl-a@example.test");
        String b = student("wl-b@example.test");
        long ea = entryId(join(a, full.getId()));
        long eb = entryId(join(b, full.getId()));
        Users deactivated = users.findByEmail("wl-a@example.test").orElseThrow();
        deactivated.setEnabled(false);
        users.save(deactivated);

        drop(holder, holderEnrollment).andExpect(status().isOk());
        assertThat(waitlist.findById(ea).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.SKIPPED);
        assertThat(waitlist.findById(ea).orElseThrow().getStatusNote()).startsWith("Skipped:");
        assertThat(waitlist.findById(eb).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.PROMOTED);
    }

    @Test @DisplayName("WL-07b promotion in one section releases the student's place in the other section's queue")
    void wl07bOtherQueueReleased() throws Exception {
        String a = student("wl-a@example.test");
        long inFull = entryId(join(a, full.getId()));
        long inOther = entryId(join(a, other.getId()));
        drop(holder, holderEnrollment);
        assertThat(waitlist.findById(inFull).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.PROMOTED);
        WaitlistEntry released = waitlist.findById(inOther).orElseThrow();
        assertThat(released.getStatus()).isEqualTo(WaitlistStatus.CANCELLED);
        assertThat(released.getStatusNote()).isEqualTo("You were enrolled in another section of this course.");
    }

    @Test @DisplayName("WL-08 capacity is never exceeded: one seat, two waiting, one promotion")
    void wl08NeverOverCapacity() throws Exception {
        join(student("wl-a@example.test"), full.getId());
        join(student("wl-b@example.test"), full.getId());
        drop(holder, holderEnrollment);
        assertThat(enrollments.countEnrolledBySection(full.getId())).isEqualTo(1);
        assertThat(waitlist.countBySectionIdAndStatus(full.getId(), WaitlistStatus.WAITING)).isEqualTo(1);
    }

    @Test @DisplayName("WL-09 a student may cancel; rejoining goes to the end of the queue")
    void wl09CancelAndRejoin() throws Exception {
        String a = student("wl-a@example.test");
        long first = entryId(join(a, full.getId()));
        join(student("wl-b@example.test"), full.getId());
        cancel(a, first).andExpect(status().isOk()).andExpect(jsonPath("$.message").value("You left the waiting list."));
        cancel(a, first).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This waiting-list entry is no longer active"));
        join(a, full.getId()).andExpect(jsonPath("$.data.position").value(2));
        assertThat(waitlist.findById(first).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.CANCELLED);
    }

    @Test @DisplayName("WL-10 with an empty queue a withdrawal simply leaves a free seat")
    void wl10EmptyQueue() throws Exception {
        drop(holder, holderEnrollment).andExpect(status().isOk());
        assertThat(waitlist.count()).isZero();
        mvc.perform(get("/api/student/sections/available").header("Authorization", "Bearer " + holder))
                .andExpect(jsonPath("$.data[?(@.id == " + full.getId() + ")].availableSeats").value(1))
                .andExpect(jsonPath("$.data[?(@.id == " + full.getId() + ")].waitingCount").value(0));
        enroll(student("wl-a@example.test"), full.getId()).andExpect(status().isOk());
    }

    @Test @DisplayName("WL-11 when an admin adds seats, students are promoted up to the number of new seats")
    void wl11CapacityIncreasePromotesSeveral() throws Exception {
        String admin = adminToken();
        long ea = entryId(join(student("wl-a@example.test"), full.getId()));
        long eb = entryId(join(student("wl-b@example.test"), full.getId()));
        long ec = entryId(join(student("wl-c@example.test"), full.getId()));
        mvc.perform(get("/api/admin/sections/" + full.getId() + "/waitlist").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(3))
                .andExpect(jsonPath("$.data[0].id").value(ea)).andExpect(jsonPath("$.data[2].position").value(3));

        mvc.perform(put("/api/admin/sections/" + full.getId()).header("Authorization", "Bearer " + admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"capacity\":3}")).andExpect(status().isOk());
        assertThat(waitlist.findById(ea).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.PROMOTED);
        assertThat(waitlist.findById(eb).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.PROMOTED);
        assertThat(waitlist.findById(ec).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.WAITING);
        assertThat(enrollments.countEnrolledBySection(full.getId())).isEqualTo(3);
    }

    @Test @DisplayName("Direct enrollment elsewhere in the course releases the student's waiting place")
    void directEnrollmentReleasesQueuePlace() throws Exception {
        String a = student("wl-a@example.test");
        long entry = entryId(join(a, full.getId()));
        mvc.perform(put("/api/admin/sections/" + other.getId()).header("Authorization", "Bearer " + adminToken())
                .contentType(MediaType.APPLICATION_JSON).content("{\"capacity\":2}")).andExpect(status().isOk());
        enroll(a, other.getId()).andExpect(status().isOk());
        WaitlistEntry e = waitlist.findById(entry).orElseThrow();
        assertThat(e.getStatus()).isEqualTo(WaitlistStatus.CANCELLED);
        assertThat(e.getStatusNote()).isEqualTo("You enrolled in this course directly.");
    }

    @Test @DisplayName("Only admins can read a section queue; deleting a section removes its queue")
    void adminQueueAccessAndSectionDelete() throws Exception {
        String a = student("wl-a@example.test");
        join(a, full.getId());
        mvc.perform(get("/api/admin/sections/" + full.getId() + "/waitlist").header("Authorization", "Bearer " + a))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/sections/999999/waitlist").header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/student/sections/available").header("Authorization", "Bearer " + a))
                .andExpect(jsonPath("$.data[?(@.id == " + full.getId() + ")].waitingCount").value(1));
        mvc.perform(delete("/api/admin/sections/" + full.getId()).header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isOk());
        assertThat(waitlist.countBySectionIdAndStatus(full.getId(), WaitlistStatus.WAITING)).isZero();
    }

    // ------------------------------------------------------------------ helpers
    private Sections section(Courses c, int capacity) {
        return sections.save(Sections.builder().courseId(c.getId()).instructorId(instructor.getId())
                .semester("Fall").room("R1").schedule("Mon 10:00").capacity(capacity).build());
    }

    private ResultActions join(String token, Long sectionId) throws Exception {
        return mvc.perform(post("/api/student/waitlist").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"sectionId\":" + sectionId + "}"));
    }

    private ResultActions cancel(String token, Long entryId) throws Exception {
        return mvc.perform(post("/api/student/waitlist/" + entryId + "/cancel").header("Authorization", "Bearer " + token));
    }

    private ResultActions enroll(String token, Long sectionId) throws Exception {
        return mvc.perform(post("/api/student/enrollments").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"sectionId\":" + sectionId + "}"));
    }

    private ResultActions drop(String token, long enrollmentId) throws Exception {
        return mvc.perform(post("/api/student/enrollments/" + enrollmentId + "/drop").header("Authorization", "Bearer " + token));
    }

    private long entryId(ResultActions result) throws Exception {
        JsonNode body = json.readTree(result.andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        return body.path("data").path("id").asLong();
    }

    private long enrollId(String token, Long sectionId) throws Exception {
        String body = enroll(token, sectionId).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("data").asLong();
    }

    private Long userId(String email) {
        return users.findByEmail(email).orElseThrow().getId();
    }

    private String adminToken() throws Exception {
        if (users.findByEmail("wl-admin@example.test").isEmpty()) {
            users.save(Users.builder().name("WL Admin").email("wl-admin@example.test")
                    .password(encoder.encode("synthetic-test-password")).role("ADMIN").enabled(true).build());
        }
        return login("wl-admin@example.test");
    }

    private String student(String email) throws Exception {
        users.save(Users.builder().name(email).email(email).password(encoder.encode("synthetic-test-password"))
                .role("STUDENT").enabled(true).build());
        return login(email);
    }

    private String login(String email) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", "synthetic-test-password"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("data").path("token").asText();
    }
}
