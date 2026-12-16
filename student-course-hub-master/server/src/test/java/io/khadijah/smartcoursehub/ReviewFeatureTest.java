package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.Courses;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.CourseReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Feature D: course reviews by currently enrolled students. */
@Transactional
class ReviewFeatureTest extends FeatureTestBase {
    @Autowired CourseReviewRepository reviews;

    Users instructor;
    Courses course;
    Sections section;

    @BeforeEach
    void data() {
        instructor = user("rv-ins", "INSTRUCTOR");
        course = course("RV1", 3);
        section = section(course, instructor, 10);
    }

    private String url() {
        return "/api/student/courses/" + course.getId() + "/review";
    }

    @Test @DisplayName("an enrolled student can review a course and update the same review")
    void enrolledStudentCanReviewAndUpdate() throws Exception {
        Users s = user("rv-s", "STUDENT");
        enroll(s, section);
        doPost(url(), s, Map.of("rating", 4, "comment", "Good")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").value(4));
        doPost(url(), s, Map.of("rating", 5, "comment", "Even better")).andExpect(status().isOk());
        assertThat(reviews.count()).isGreaterThanOrEqualTo(1);
        doGet("/api/courses/" + course.getId() + "/reviews", s).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.reviewCount").value(1))
                .andExpect(jsonPath("$.data.averageRating").value(5.0))
                .andExpect(jsonPath("$.data.reviews[0].comment").value("Even better"))
                .andExpect(jsonPath("$.data.reviews[0].mine").value(true))
                .andExpect(jsonPath("$.data.reviews[0].studentName").value("rv-s"));
    }

    @Test @DisplayName("a student who is not enrolled cannot review")
    void notEnrolledRejected() throws Exception {
        doPost(url(), user("rv-s", "STUDENT"), Map.of("rating", 4)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You can only review a course you are currently enrolled in."));
    }

    @Test @DisplayName("after dropping, a student cannot write a review but can delete their own")
    void droppedCannotCreateButCanDelete() throws Exception {
        Users s = user("rv-s", "STUDENT");
        long enrollment = enroll(s, section);
        doPost(url(), s, Map.of("rating", 3)).andExpect(status().isOk());
        doPost("/api/student/enrollments/" + enrollment + "/drop", s, null).andExpect(status().isOk());
        doPost(url(), s, Map.of("rating", 1)).andExpect(status().isBadRequest());
        doDelete(url(), s).andExpect(status().isOk());
        doGet("/api/courses/" + course.getId() + "/reviews", s).andExpect(jsonPath("$.data.reviewCount").value(0));
    }

    @Test @DisplayName("ratings outside 1-5 are refused")
    void ratingOutOfRangeRejected() throws Exception {
        Users s = user("rv-s", "STUDENT");
        enroll(s, section);
        doPost(url(), s, Map.of("rating", 0)).andExpect(status().isBadRequest());
        doPost(url(), s, Map.of("rating", 6)).andExpect(status().isBadRequest());
    }

    @Test @DisplayName("an admin can remove a review")
    void adminDelete() throws Exception {
        Users s = user("rv-s", "STUDENT");
        enroll(s, section);
        long id = data(doPost(url(), s, Map.of("rating", 2, "comment", "rude words"))).path("id").asLong();
        doDelete("/api/admin/reviews/" + id, user("rv-admin", "ADMIN")).andExpect(status().isOk());
        assertThat(reviews.findById(id)).isEmpty();
    }

    @Test @DisplayName("a student cannot use the admin delete")
    void studentCannotUseAdminDelete() throws Exception {
        Users s = user("rv-s", "STUDENT");
        enroll(s, section);
        long id = data(doPost(url(), s, Map.of("rating", 2))).path("id").asLong();
        doDelete("/api/admin/reviews/" + id, s).andExpect(status().isForbidden());
    }

    @Test @DisplayName("available sections carry the course's average rating and review count")
    void availableSectionsCarryAverageAndCount() throws Exception {
        Users a = user("rv-a", "STUDENT"), b = user("rv-b", "STUDENT");
        enroll(a, section); enroll(b, section);
        doPost(url(), a, Map.of("rating", 4)).andExpect(status().isOk());
        doPost(url(), b, Map.of("rating", 5)).andExpect(status().isOk());
        doGet("/api/student/sections/available", a)
                .andExpect(jsonPath("$.data[?(@.id == " + section.getId() + ")].averageRating").value(4.5))
                .andExpect(jsonPath("$.data[?(@.id == " + section.getId() + ")].reviewCount").value(2));
    }
}
