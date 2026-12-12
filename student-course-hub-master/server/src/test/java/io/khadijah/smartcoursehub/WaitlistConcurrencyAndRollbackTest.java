package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.config.DataInitializer;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.*;
import io.khadijah.smartcoursehub.service.EnrollmentsService;
import io.khadijah.smartcoursehub.service.WaitlistService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.reset;

/**
 * M5 / MR-07: WL-03/WL-08 under real concurrency and WL-12 rollback. Not @Transactional on
 * purpose: every service call commits on its own, like real HTTP requests. Rows are removed
 * in @AfterEach so the shared in-memory test database stays clean for other test classes.
 */
@SpringBootTest
class WaitlistConcurrencyAndRollbackTest {
    @Autowired UsersRepository users;
    @Autowired CoursesRepository courses;
    @Autowired SectionsRepository sections;
    @Autowired EnrollmentsRepository enrollments;
    @Autowired WaitlistRepository waitlist;
    @Autowired EnrollmentsService enrollmentsService;
    @MockitoSpyBean WaitlistService waitlistService;
    @MockitoBean DataInitializer initializer;

    final List<Long> userIds = new ArrayList<>();
    Courses course;
    Sections section;

    @BeforeEach
    void data() {
        course = courses.save(Courses.builder().code("WLC-1").title("Concurrency").creditHours(3).build());
        Users instructor = user("wlc-instructor@example.test", "INSTRUCTOR");
        section = sections.save(Sections.builder().courseId(course.getId()).instructorId(instructor.getId())
                .semester("Fall").capacity(2).build());
    }

    @AfterEach
    void cleanUp() {
        reset(waitlistService);
        waitlist.deleteAll(waitlist.findAll().stream().filter(w -> w.getSectionId().equals(section.getId())).toList());
        enrollments.deleteAll(enrollments.findBySectionId(section.getId()));
        sections.deleteById(section.getId());
        courses.deleteById(course.getId());
        users.deleteAllById(userIds);
    }

    @Test @DisplayName("WL-08 twenty students racing for 2 seats: exactly 2 enrolled, never more")
    void concurrentEnrollmentsCannotExceedCapacity() throws Exception {
        List<Long> students = new ArrayList<>();
        for (int i = 0; i < 20; i++) students.add(user("wlc-race-" + i + "@example.test", "STUDENT").getId());
        AtomicInteger ok = new AtomicInteger();
        AtomicInteger full = new AtomicInteger();
        runConcurrently(students, id -> {
            try {
                enrollmentsService.enroll(id, section.getId());
                ok.incrementAndGet();
            } catch (IllegalStateException e) {
                if (e.getMessage().startsWith("Section full")) full.incrementAndGet();
            }
        });
        assertThat(ok.get()).isEqualTo(2);
        assertThat(full.get()).isEqualTo(18);
        assertThat(enrollments.countEnrolledBySection(section.getId())).isEqualTo(2);
    }

    @Test @DisplayName("WL-03 the same student joining 10 times at once gets exactly one entry")
    void concurrentDuplicateJoinsCreateOneEntry() throws Exception {
        fillSection();
        Long student = user("wlc-dup@example.test", "STUDENT").getId();
        List<Long> sameStudentTenTimes = new ArrayList<>();
        for (int i = 0; i < 10; i++) sameStudentTenTimes.add(student);
        runConcurrently(sameStudentTenTimes, id -> {
            try {
                waitlistService.join(id, section.getId());
            } catch (IllegalStateException ignored) {
                // "already on the waiting list" is the expected answer for 9 of the 10 calls
            }
        });
        assertThat(waitlist.countBySectionIdAndStatus(section.getId(), WaitlistStatus.WAITING)).isEqualTo(1);
    }

    @Test @DisplayName("WL-12 if promotion fails, the drop and the half-made promotion are rolled back")
    void promotionFailureRollsBackEverything() {
        List<Long> holders = fillSection();
        Long waiting = user("wlc-waiting@example.test", "STUDENT").getId();
        Long entryId = waitlistService.join(waiting, section.getId()).getId();
        Long enrollmentId = enrollments.findByStudentIdAndSectionId(holders.get(0), section.getId()).orElseThrow().getId();

        doAnswer(invocation -> {
            invocation.callRealMethod(); // promotion really writes the new enrollment...
            throw new IllegalStateException("Simulated failure while promoting from the waiting list");
        }).when(waitlistService).promoteWaiting(anyLong());

        assertThatThrownBy(() -> enrollmentsService.drop(holders.get(0), enrollmentId))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Simulated failure while promoting from the waiting list");

        // ...but nothing was committed: holder still enrolled, waiting student still waiting
        assertThat(enrollments.findById(enrollmentId).orElseThrow().getStatus()).isEqualTo("ENROLLED");
        assertThat(enrollments.findByStudentIdAndSectionId(waiting, section.getId())).isEmpty();
        assertThat(waitlist.findById(entryId).orElseThrow().getStatus()).isEqualTo(WaitlistStatus.WAITING);
        assertThat(enrollments.countEnrolledBySection(section.getId())).isEqualTo(2);
    }

    // ---------------------------------------------------------------- helpers
    private List<Long> fillSection() {
        List<Long> holders = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            Long id = user("wlc-holder-" + i + "@example.test", "STUDENT").getId();
            enrollmentsService.enroll(id, section.getId());
            holders.add(id);
        }
        return holders;
    }

    private void runConcurrently(List<Long> ids, java.util.function.Consumer<Long> action) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(ids.size());
        CountDownLatch start = new CountDownLatch(1);
        List<Future<?>> futures = new ArrayList<>();
        for (Long id : ids) {
            futures.add(pool.submit(() -> {
                start.await();
                action.accept(id);
                return null;
            }));
        }
        start.countDown();
        for (Future<?> f : futures) f.get(60, TimeUnit.SECONDS);
        pool.shutdown();
    }

    private Users user(String email, String role) {
        Users u = users.save(Users.builder().name(email).email(email).password("not-used-for-login")
                .role(role).enabled(true).build());
        userIds.add(u.getId());
        return u;
    }
}
