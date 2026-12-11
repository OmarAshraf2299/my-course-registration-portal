package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.SectionsRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.sql.Connection;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Milestone 4 / MR-04 (adaptive): the portable "local" profile must start the full
 * application on embedded H2 (no MySQL server) and seed the course catalog.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:m4_local_profile_test;MODE=MySQL;DB_CLOSE_DELAY=-1")
@ActiveProfiles("local")
class LocalProfileCompatibilityTest {
    @Autowired Environment env;
    @Autowired DataSource dataSource;
    @Autowired CoursesRepository courses;
    @Autowired SectionsRepository sections;

    @Test
    void localProfileRunsOnEmbeddedH2AndSeedsCatalog() throws Exception {
        assertThat(env.getActiveProfiles()).contains("local");
        try (Connection connection = dataSource.getConnection()) {
            assertThat(connection.getMetaData().getDatabaseProductName()).isEqualTo("H2");
        }
        assertThat(courses.count()).isPositive();
        assertThat(sections.count()).isPositive();
    }
}
