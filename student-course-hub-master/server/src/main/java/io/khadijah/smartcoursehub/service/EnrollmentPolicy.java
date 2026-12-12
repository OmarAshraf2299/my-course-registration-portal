package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.entity.EnrollmentStatus;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.SectionsRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import org.springframework.stereotype.Component;

import java.util.NoSuchElementException;

/**
 * M5 / MR-06 (preventive refactoring).
 *
 * Before Milestone 5 the "does the section exist / is it full / is the student
 * already in this course" checks were written out inline, and the capacity check
 * appeared twice inside EnrollmentsService.enroll() plus once more in
 * SectionsService.update(). The waiting list needs the same rules a fourth and
 * fifth time, so they now live here, once, with the original error messages.
 */
@Component
public class EnrollmentPolicy {

    public static final String SECTION_FULL = "Section full. Please select a different section.";
    public static final String ALREADY_IN_COURSE = "You are already enrolled in a section for this course.";

    private final SectionsRepository sectionsRepository;
    private final EnrollmentsRepository enrollmentsRepository;
    private final UsersRepository usersRepository;

    public EnrollmentPolicy(SectionsRepository sectionsRepository,
                            EnrollmentsRepository enrollmentsRepository,
                            UsersRepository usersRepository) {
        this.sectionsRepository = sectionsRepository;
        this.enrollmentsRepository = enrollmentsRepository;
        this.usersRepository = usersRepository;
    }

    /**
     * Loads the section with a row lock so that concurrent enroll / join / drop
     * requests on the same section run one after another (cannot exceed capacity).
     */
    public Sections lockSection(Long sectionId) {
        if (sectionId == null) {
            throw new IllegalStateException("A section must be selected.");
        }
        return sectionsRepository.findByIdForUpdate(sectionId)
                .orElseThrow(() -> new NoSuchElementException("Section not found: " + sectionId));
    }

    public long enrolledCount(Long sectionId) {
        return enrollmentsRepository.countEnrolledBySection(sectionId);
    }

    public long freeSeats(Sections section) {
        return Math.max(0, section.getCapacity() - enrolledCount(section.getId()));
    }

    public boolean isFull(Sections section) {
        return freeSeats(section) == 0;
    }

    public void requireFreeSeat(Sections section) {
        if (isFull(section)) {
            throw new IllegalStateException(SECTION_FULL);
        }
    }

    public boolean isEnrolledInCourse(Long studentId, Long courseId) {
        return enrollmentsRepository.existsByStudentIdAndCourseIdAndStatus(studentId, courseId, EnrollmentStatus.ENROLLED);
    }

    public void requireNotEnrolledInCourse(Long studentId, Long courseId) {
        if (isEnrolledInCourse(studentId, courseId)) {
            throw new IllegalStateException(ALREADY_IN_COURSE);
        }
    }

    public void requireCapacityAtLeastEnrolled(Long sectionId, int newCapacity) {
        if (newCapacity < 1) {
            throw new IllegalStateException("Capacity must be at least 1");
        }
        long enrolled = enrolledCount(sectionId);
        if (newCapacity < enrolled) {
            throw new IllegalStateException("Cannot reduce capacity below current enrollment count: " + enrolled);
        }
    }

    /** An account may hold a seat only if it still exists, is a student and is active. */
    public boolean isActiveStudent(Long studentId) {
        return usersRepository.findById(studentId)
                .map(this::isActiveStudent)
                .orElse(false);
    }

    private boolean isActiveStudent(Users user) {
        return "STUDENT".equals(user.getRole()) && Boolean.TRUE.equals(user.getEnabled());
    }

    public void requireActiveStudent(Long studentId) {
        if (studentId == null || !isActiveStudent(studentId)) {
            throw new IllegalStateException("Only active student accounts can do this.");
        }
    }
}
