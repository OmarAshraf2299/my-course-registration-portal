package io.khadijah.smartcoursehub;

import com.fasterxml.jackson.databind.JsonNode;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.WaitlistRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Feature B: the admin insights figures, computed live. */
@Transactional
class InsightsFeatureTest extends FeatureTestBase {
    @Autowired EnrollmentsRepository enrollments;
    @Autowired WaitlistRepository waitlist;

    @Test @DisplayName("full sections, nearly full sections and course fill on a known dataset")
    void figuresOnKnownDataset() throws Exception {
        Users ins = user("in-ins", "INSTRUCTOR");
        Courses a = course("INA", 3), b = course("INB", 3);
        Sections full = section(a, ins, 2), ten = section(a, ins, 10), thirty = section(b, ins, 30);
        fill(full, 2);
        fill(ten, 6);
        for (int i = 0; i < 3; i++) {
            waitlist.save(WaitlistEntry.builder().studentId(user("in-w" + i, "STUDENT").getId()).sectionId(full.getId())
                    .status(WaitlistStatus.WAITING).joinedAt(LocalDateTime.now()).updatedAt(LocalDateTime.now()).build());
        }

        JsonNode d = data(doGet("/api/admin/insights", user("in-admin", "ADMIN")).andExpect(status().isOk()));

        List<JsonNode> fullRows = mine(d.path("fullSections"), "sectionId", List.of(full.getId(), ten.getId(), thirty.getId()));
        assertThat(fullRows).hasSize(1);
        assertThat(fullRows.get(0).path("sectionId").asLong()).isEqualTo(full.getId());
        assertThat(fullRows.get(0).path("waiting").asInt()).isEqualTo(3);
        assertThat(fullRows.get(0).path("courseCode").asText()).isEqualTo(a.getCode());

        List<JsonNode> nearly = mine(d.path("nearlyFull"), "sectionId", List.of(full.getId(), ten.getId(), thirty.getId()));
        assertThat(nearly).extracting(n -> n.path("sectionId").asLong()).containsExactly(ten.getId());

        List<JsonNode> top = mine(d.path("topWaitlists"), "sectionId", List.of(full.getId()));
        assertThat(top).hasSize(1);

        List<JsonNode> fill = mine(d.path("courseFill"), "courseId", List.of(a.getId(), b.getId()));
        assertThat(fill).hasSize(2);
        assertThat(fill.get(0).path("courseId").asLong()).isEqualTo(a.getId());
        assertThat(fill.get(0).path("capacity").asInt()).isEqualTo(12);
        assertThat(fill.get(0).path("enrolled").asInt()).isEqualTo(8);
        assertThat(fill.get(0).path("fillPercent").asDouble()).isEqualTo(66.7);
        assertThat(fill.get(1).path("fillPercent").asDouble()).isEqualTo(0.0);

        assertThat(d.path("totals").path("waiting").asLong()).isGreaterThanOrEqualTo(3);
        assertThat(d.path("totals").path("students").asLong()).isGreaterThanOrEqualTo(11);
    }

    @Test @DisplayName("only admins can read insights")
    void nonAdmin403() throws Exception {
        doGet("/api/admin/insights", user("in-s", "STUDENT")).andExpect(status().isForbidden());
        doGet("/api/admin/insights", user("in-i", "INSTRUCTOR")).andExpect(status().isForbidden());
    }

    private void fill(Sections s, int n) {
        for (int i = 0; i < n; i++) {
            enrollments.save(Enrollments.builder().studentId(user("in-e" + s.getId() + "-" + i, "STUDENT").getId())
                    .sectionId(s.getId()).status("ENROLLED").build());
        }
    }

    private static List<JsonNode> mine(JsonNode array, String field, List<Long> ids) {
        return StreamSupport.stream(array.spliterator(), false).filter(n -> ids.contains(n.path(field).asLong())).toList();
    }
}
