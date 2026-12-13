package io.khadijah.smartcoursehub;

import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import io.khadijah.smartcoursehub.config.DataInitializer;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * M6 / BUG-05: a token is only honoured while the account behind it still exists, is enabled and
 * still has the role written in the token. Anything else is 401, so the website signs the user out.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SessionValidityRegressionTest {
    static final String MSG = "Your session is no longer valid. Please sign in again.";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UsersRepository users;
    @Autowired PasswordEncoder encoder;
    @MockitoBean DataInitializer initializer;
    @Value("${jwt.secret}") String secret;

    Users student;
    String token;
    String admin;

    @BeforeEach
    void data() throws Exception {
        student = users.save(Users.builder().name("M6 Student").email("m6-student@example.test")
                .password(encoder.encode("synthetic-test-password")).role("STUDENT").enabled(true).build());
        users.save(Users.builder().name("M6 Admin").email("m6-admin@example.test")
                .password(encoder.encode("synthetic-test-password")).role("ADMIN").enabled(true).build());
        token = login("m6-student@example.test");
        admin = login("m6-admin@example.test");
    }

    @Test @DisplayName("Deactivated account: existing token is refused at once (401); works again after reactivation")
    void deactivatedAccountLosesAccessImmediately() throws Exception {
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        mvc.perform(post("/api/admin/users/" + student.getId() + "/deactivate").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk());
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value(MSG));
        mvc.perform(post("/api/student/enrollments").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"sectionId\":1}")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/users/" + student.getId() + "/activate").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk());
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
    }

    @Test @DisplayName("Role changed after login: old token refused")
    void roleChangeInvalidatesToken() throws Exception {
        Users u = users.findById(student.getId()).orElseThrow();
        u.setRole("INSTRUCTOR");
        users.save(u);
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test @DisplayName("Deleted account: token refused")
    void deletedAccount() throws Exception {
        users.deleteById(student.getId());
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test @DisplayName("Garbage, wrongly signed and expired tokens: 401 instead of silent 403")
    void brokenTokens() throws Exception {
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value(MSG));
        String otherSecret = Jwts.builder().setSubject("m6-student@example.test").claim("role", "STUDENT")
                .claim("userId", student.getId()).setExpiration(new Date(System.currentTimeMillis() + 60000))
                .signWith(Keys.hmacShaKeyFor("a-completely-different-secret-key-of-enough-length!!".getBytes(StandardCharsets.UTF_8)))
                .compact();
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + otherSecret))
                .andExpect(status().isUnauthorized());
        String expired = Jwts.builder().setSubject("m6-student@example.test").claim("role", "STUDENT")
                .claim("userId", student.getId()).setIssuedAt(new Date(System.currentTimeMillis() - 120000))
                .setExpiration(new Date(System.currentTimeMillis() - 60000))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8))).compact();
        mvc.perform(get("/api/student/enrollments").header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized());
    }

    @Test @DisplayName("A stale token in the browser never blocks signing in again; no token is still 403")
    void loginStillWorksWithStaleHeader() throws Exception {
        mvc.perform(post("/api/auth/login").header("Authorization", "Bearer not-a-jwt")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", "m6-student@example.test", "password", "synthetic-test-password"))))
                .andExpect(status().isOk());
        mvc.perform(get("/api/student/enrollments")).andExpect(status().isForbidden());
    }

    @Test @DisplayName("Deactivated account cannot log in (unchanged behaviour)")
    void deactivatedCannotLogin() throws Exception {
        Users u = users.findById(student.getId()).orElseThrow();
        u.setEnabled(false);
        users.save(u);
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", "m6-student@example.test", "password", "synthetic-test-password"))))
                .andExpect(status().isBadRequest());
    }

    private String login(String email) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", "synthetic-test-password"))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("data").path("token").asText();
    }
}
