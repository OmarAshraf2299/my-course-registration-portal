package io.khadijah.smartcoursehub;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.khadijah.smartcoursehub.config.DataInitializer;
import io.khadijah.smartcoursehub.entity.Courses;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.SectionsRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.*;
import java.util.stream.Collectors;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Shared helpers for the dynamic-site feature tests. Subclasses that are not @Transactional commit
 * real rows (needed for after-commit notifications); everything they create is tracked here and
 * removed in {@link #cleanUpTrackedRows()} so the shared in-memory database stays clean.
 */
@SpringBootTest
@AutoConfigureMockMvc
abstract class FeatureTestBase {
    static final String PASSWORD = "synthetic-test-password";

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected UsersRepository users;
    @Autowired protected CoursesRepository courses;
    @Autowired protected SectionsRepository sections;
    @Autowired protected PasswordEncoder encoder;
    @Autowired protected JdbcTemplate jdbc;
    @MockitoBean DataInitializer initializer;

    protected final List<Long> userIds = new ArrayList<>();
    protected final List<Long> courseIds = new ArrayList<>();
    protected final List<Long> sectionIds = new ArrayList<>();
    private final Map<String, String> tokens = new HashMap<>();
    private final String run = UUID.randomUUID().toString().substring(0, 8);

    /** A unique email for this test run, so committed rows never collide between tests. */
    protected String email(String name) {
        return name + "-" + run + "@example.test";
    }

    protected Users user(String name, String role) {
        Users u = users.save(Users.builder().name(name).email(email(name)).password(encoder.encode(PASSWORD))
                .role(role).enabled(true).build());
        userIds.add(u.getId());
        return u;
    }

    protected Courses course(String code, int creditHours) {
        Courses c = courses.save(Courses.builder().code(code + "-" + run.substring(0, 4)).title("Course " + code)
                .creditHours(creditHours).build());
        courseIds.add(c.getId());
        return c;
    }

    protected Sections section(Courses course, Users instructor, int capacity) {
        Sections s = sections.save(Sections.builder().courseId(course.getId()).instructorId(instructor.getId())
                .semester("Fall").capacity(capacity).build());
        sectionIds.add(s.getId());
        return s;
    }

    protected String token(Users u) throws Exception {
        String cached = tokens.get(u.getEmail());
        if (cached != null) return cached;
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", u.getEmail(), "password", PASSWORD))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String t = json.readTree(body).path("data").path("token").asText();
        tokens.put(u.getEmail(), t);
        return t;
    }

    protected ResultActions call(MockHttpServletRequestBuilder req, Users as, Object body) throws Exception {
        if (as != null) req.header("Authorization", "Bearer " + token(as));
        if (body != null) req.contentType(MediaType.APPLICATION_JSON)
                .content(body instanceof String s ? s : json.writeValueAsString(body));
        return mvc.perform(req);
    }

    protected ResultActions doGet(String url, Users as) throws Exception { return call(get(url), as, null); }
    protected ResultActions doPost(String url, Users as, Object body) throws Exception { return call(post(url), as, body); }
    protected ResultActions doPut(String url, Users as, Object body) throws Exception { return call(put(url), as, body); }
    protected ResultActions doDelete(String url, Users as) throws Exception { return call(delete(url), as, null); }

    protected JsonNode data(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString()).path("data");
    }

    /** Enrolls through the real endpoint and returns the enrollment id. */
    protected long enroll(Users student, Sections s) throws Exception {
        return data(doPost("/api/student/enrollments", student, Map.of("sectionId", s.getId()))
                .andExpect(status().isOk())).asLong();
    }

    @AfterEach
    void cleanUpTrackedRows() {
        String u = ids(userIds), s = ids(sectionIds), c = ids(courseIds);
        // Child tables first. Tables added by later features may not exist yet: skip those quietly.
        exec("DELETE FROM notifications WHERE user_id IN " + u);
        exec("DELETE FROM course_reviews WHERE student_id IN " + u + " OR course_id IN " + c);
        exec("DELETE FROM payments WHERE student_id IN " + u);
        exec("DELETE FROM tuition_charges WHERE student_id IN " + u + " OR section_id IN " + s);
        exec("DELETE FROM attendance WHERE session_id IN (SELECT id FROM class_sessions WHERE section_id IN " + s + ")");
        exec("DELETE FROM class_sessions WHERE section_id IN " + s);
        exec("DELETE FROM submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE section_id IN " + s + ")");
        exec("DELETE FROM assignments WHERE section_id IN " + s);
        exec("DELETE FROM waitlist_entries WHERE section_id IN " + s + " OR student_id IN " + u);
        exec("DELETE FROM enrollments WHERE section_id IN " + s + " OR student_id IN " + u);
        exec("DELETE FROM announcements WHERE created_by IN " + u);
        exec("DELETE FROM sections WHERE id IN " + s);
        exec("DELETE FROM courses WHERE id IN " + c);
        exec("DELETE FROM users WHERE id IN " + u);
        userIds.clear(); sectionIds.clear(); courseIds.clear(); tokens.clear();
    }

    private static String ids(List<Long> list) {
        return list.isEmpty() ? "(-1)" : list.stream().map(String::valueOf).collect(Collectors.joining(",", "(", ")"));
    }

    private void exec(String sql) {
        try { jdbc.update(sql); } catch (Exception ignored) { /* table not created yet */ }
    }
}
