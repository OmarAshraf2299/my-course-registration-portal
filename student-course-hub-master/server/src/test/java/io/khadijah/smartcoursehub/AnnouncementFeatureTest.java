package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.Announcement;
import io.khadijah.smartcoursehub.entity.Audience;
import io.khadijah.smartcoursehub.entity.NotificationType;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.AnnouncementRepository;
import io.khadijah.smartcoursehub.repository.NotificationRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Admin announcements with an audience and an optional end date. Not @Transactional (notifications). */
class AnnouncementFeatureTest extends FeatureTestBase {
    @Autowired AnnouncementRepository announcements;
    @Autowired NotificationRepository notifications;

    private Map<String, Object> body(String title, String audience) {
        Map<String, Object> m = new HashMap<>();
        m.put("title", title);
        m.put("message", "Message for " + title);
        m.put("audience", audience);
        return m;
    }

    private long create(Users admin, String title, String audience) throws Exception {
        return data(doPost("/api/admin/announcements", admin, body(title, audience)).andExpect(status().isOk()))
                .path("id").asLong();
    }

    @Test @DisplayName("an admin can create, list, edit and delete announcements")
    void adminCrud() throws Exception {
        Users admin = user("an-admin", "ADMIN");
        long id = create(admin, "Exam week", "ALL");
        doGet("/api/admin/announcements", admin).andExpect(jsonPath("$.data[?(@.id == " + id + ")].title")
                .value(contains("Exam week")));
        Map<String, Object> edit = body("Exam week moved", "STUDENT");
        doPut("/api/admin/announcements/" + id, admin, edit).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title").value("Exam week moved"))
                .andExpect(jsonPath("$.data.audience").value("STUDENT"));
        doDelete("/api/admin/announcements/" + id, admin).andExpect(status().isOk());
        assertThat(announcements.findById(id)).isEmpty();
        doDelete("/api/admin/announcements/" + id, admin).andExpect(status().isNotFound());
    }

    @Test @DisplayName("a student sees STUDENT and ALL announcements but not INSTRUCTOR ones")
    void studentSeesStudentAndAllButNotInstructorOnly() throws Exception {
        Users admin = user("an-admin", "ADMIN"), student = user("an-student", "STUDENT");
        Users instructor = user("an-instructor", "INSTRUCTOR");
        create(admin, "For all", "ALL");
        create(admin, "For students", "STUDENT");
        create(admin, "For instructors", "INSTRUCTOR");
        doGet("/api/announcements", student).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].title", hasItems("For all", "For students")))
                .andExpect(jsonPath("$.data[*].title", not(hasItem("For instructors"))));
        doGet("/api/announcements", instructor)
                .andExpect(jsonPath("$.data[*].title", hasItems("For all", "For instructors")))
                .andExpect(jsonPath("$.data[*].title", not(hasItem("For students"))));
        doGet("/api/announcements", admin)
                .andExpect(jsonPath("$.data[*].title", hasItems("For all", "For students", "For instructors")));
    }

    @Test @DisplayName("an announcement whose end date has passed is hidden")
    void expiredHidden() throws Exception {
        Users admin = user("an-admin", "ADMIN"), student = user("an-student", "STUDENT");
        announcements.save(Announcement.builder().title("Old news").message("m").audience(Audience.ALL)
                .endsAt(LocalDateTime.now().minusHours(1)).createdAt(LocalDateTime.now().minusDays(2))
                .updatedAt(LocalDateTime.now().minusDays(2)).createdBy(admin.getId()).build());
        doGet("/api/announcements", student).andExpect(jsonPath("$.data[*].title", not(hasItem("Old news"))));
    }

    @Test @DisplayName("creating notifies only the audience, once")
    void createNotifiesAudienceOnly() throws Exception {
        Users admin = user("an-admin", "ADMIN"), s1 = user("an-s1", "STUDENT"), s2 = user("an-s2", "STUDENT");
        Users instructor = user("an-instructor", "INSTRUCTOR");
        long id = create(admin, "Library hours", "STUDENT");
        assertThat(notifications.countByUserIdAndType(s1.getId(), NotificationType.ANNOUNCEMENT)).isEqualTo(1);
        assertThat(notifications.countByUserIdAndType(s2.getId(), NotificationType.ANNOUNCEMENT)).isEqualTo(1);
        assertThat(notifications.countByUserIdAndType(instructor.getId(), NotificationType.ANNOUNCEMENT)).isZero();
        assertThat(notifications.countByUserIdAndType(admin.getId(), NotificationType.ANNOUNCEMENT)).isZero();
        doGet("/api/notifications", s1).andExpect(jsonPath("$.data.items[0].title").value("Library hours"))
                .andExpect(jsonPath("$.data.items[0].link").value("/student"));
        doPut("/api/admin/announcements/" + id, admin, body("Library hours (edited)", "STUDENT"));
        assertThat(notifications.countByUserIdAndType(s1.getId(), NotificationType.ANNOUNCEMENT)).isEqualTo(1);
    }

    @Test @DisplayName("an end date in the past is refused")
    void pastEndsAtRejected() throws Exception {
        Map<String, Object> b = body("Late", "ALL");
        b.put("endsAt", LocalDateTime.now().minusDays(1).withNano(0).toString());
        doPost("/api/admin/announcements", user("an-admin", "ADMIN"), b).andExpect(status().isBadRequest());
    }

    @Test @DisplayName("only an admin can create announcements")
    void nonAdminCannotCreate() throws Exception {
        doPost("/api/admin/announcements", user("an-student", "STUDENT"), body("x", "ALL"))
                .andExpect(status().isForbidden());
        doPost("/api/admin/announcements", user("an-instructor", "INSTRUCTOR"), body("x", "ALL"))
                .andExpect(status().isForbidden());
    }
}
