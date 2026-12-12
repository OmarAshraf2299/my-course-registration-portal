package io.khadijah.smartcoursehub;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.khadijah.smartcoursehub.config.DataInitializer;
import io.khadijah.smartcoursehub.entity.Courses;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.SectionsRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import org.junit.jupiter.api.BeforeEach;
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

/**
 * M5 / MR-06: characterization tests written BEFORE the preventive refactoring.
 * They pin the existing enroll / drop / capacity behaviour (status codes and the
 * exact messages users see) so the refactoring can prove it changed nothing.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class EnrollmentCharacterizationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UsersRepository users;
    @Autowired CoursesRepository courses;
    @Autowired SectionsRepository sections;
    @Autowired EnrollmentsRepository enrollments;
    @Autowired PasswordEncoder encoder;
    @MockitoBean DataInitializer initializer;

    Courses course;
    Sections sectionA;
    Sections sectionB;
    String admin;

    @BeforeEach
    void data() throws Exception {
        course = courses.save(Courses.builder().code("CH-101").title("Characterization").creditHours(3).build());
        Users instructor = users.save(Users.builder().name("CH Instructor").email("ch-instructor@example.test")
                .password(encoder.encode("synthetic-test-password")).role("INSTRUCTOR").enabled(true).build());
        sectionA = sections.save(Sections.builder().courseId(course.getId()).instructorId(instructor.getId())
                .semester("Fall").capacity(1).build());
        sectionB = sections.save(Sections.builder().courseId(course.getId()).instructorId(instructor.getId())
                .semester("Fall").capacity(5).build());
        users.save(Users.builder().name("CH Admin").email("ch-admin@example.test")
                .password(encoder.encode("synthetic-test-password")).role("ADMIN").enabled(true).build());
        admin = login("ch-admin@example.test");
    }

    @Test
    void enrollSucceedsThenSecondSectionOfSameCourseIsRejected() throws Exception {
        String s = student("ch-s1@example.test");
        enroll(s, sectionB.getId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Enrollment successful"));
        enroll(s, sectionA.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You are already enrolled in a section for this course."));
        enroll(s, sectionB.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You are already enrolled in a section for this course."));
    }

    @Test
    void fullSectionIsRejectedWithOriginalMessage() throws Exception {
        enroll(student("ch-s1@example.test"), sectionA.getId()).andExpect(status().isOk());
        enroll(student("ch-s2@example.test"), sectionA.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Section full. Please select a different section."));
    }

    @Test
    void dropThenReEnrollReusesTheSameEnrollmentRow() throws Exception {
        String s = student("ch-s1@example.test");
        long id = enrollId(s, sectionA.getId());
        mvc.perform(post("/api/student/enrollments/" + id + "/drop").header("Authorization", "Bearer " + s))
                .andExpect(status().isOk()).andExpect(jsonPath("$.message").value("Course dropped successfully"));
        mvc.perform(post("/api/student/enrollments/" + id + "/drop").header("Authorization", "Bearer " + s))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You have already dropped this course"));
        assertThat(enrollId(s, sectionA.getId())).isEqualTo(id);
        assertThat(enrollments.findById(id).orElseThrow().getStatus()).isEqualTo("ENROLLED");
    }

    @Test
    void reEnrollAfterDropStillRespectsCapacity() throws Exception {
        String s1 = student("ch-s1@example.test");
        long id = enrollId(s1, sectionA.getId());
        mvc.perform(post("/api/student/enrollments/" + id + "/drop").header("Authorization", "Bearer " + s1));
        enroll(student("ch-s2@example.test"), sectionA.getId()).andExpect(status().isOk());
        enroll(s1, sectionA.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Section full. Please select a different section."));
    }

    @Test
    void studentCannotDropSomeoneElsesEnrollment() throws Exception {
        long id = enrollId(student("ch-s1@example.test"), sectionB.getId());
        mvc.perform(post("/api/student/enrollments/" + id + "/drop")
                        .header("Authorization", "Bearer " + student("ch-s2@example.test")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("This enrollment does not belong to you"));
    }

    @Test
    void unknownSectionAndMissingSectionId() throws Exception {
        String s = student("ch-s1@example.test");
        enroll(s, 999999L).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Section not found: 999999"));
        mvc.perform(post("/api/student/enrollments").header("Authorization", "Bearer " + s)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminCannotReduceCapacityBelowEnrollment() throws Exception {
        enroll(student("ch-s1@example.test"), sectionB.getId());
        enroll(student("ch-s2@example.test"), sectionB.getId());
        mvc.perform(put("/api/admin/sections/" + sectionB.getId()).header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"capacity\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Cannot reduce capacity below current enrollment count: 2"));
        mvc.perform(put("/api/admin/sections/" + sectionB.getId()).header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"capacity\":2}"))
                .andExpect(status().isOk());
    }

    @Test
    void sectionListReportsSeats() throws Exception {
        String s = student("ch-s1@example.test");
        enroll(s, sectionB.getId());
        mvc.perform(get("/api/student/sections/available").header("Authorization", "Bearer " + s))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.id == " + sectionB.getId() + ")].enrolledCount").value(1))
                .andExpect(jsonPath("$.data[?(@.id == " + sectionB.getId() + ")].availableSeats").value(4));
    }

    // ---- helpers ----
    private ResultActions enroll(String token, Long sectionId) throws Exception {
        return mvc.perform(post("/api/student/enrollments").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"sectionId\":" + sectionId + "}"));
    }

    private long enrollId(String token, Long sectionId) throws Exception {
        String body = enroll(token, sectionId).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("data").asLong();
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
