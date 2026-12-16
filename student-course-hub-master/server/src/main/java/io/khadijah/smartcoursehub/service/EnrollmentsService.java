package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.entity.ChargeStatus;

import io.khadijah.smartcoursehub.dto.EnrollmentsDTO;
import io.khadijah.smartcoursehub.entity.EnrollmentStatus;
import io.khadijah.smartcoursehub.entity.Enrollments;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.SectionsRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@Service
public class EnrollmentsService {

    @Autowired
    private BillingService billingService;

    @Autowired
    private io.khadijah.smartcoursehub.repository.TuitionChargeRepository tuitionChargeRepository;

    @Autowired
    private EnrollmentsRepository enrollmentsRepository;

    @Autowired
    private SectionsRepository sectionsRepository;

    @Autowired
    private CoursesRepository coursesRepository;

    @Autowired
    private UsersRepository usersRepository;

    @Autowired
    private EnrollmentPolicy enrollmentPolicy;

    @Autowired
    private WaitlistService waitlistService;

    /**
     * M5 / MR-06: the section lookup, "already in this course" and capacity rules now
     * come from EnrollmentPolicy. Before, the capacity check was written twice in this
     * method (once for re-enrolling a DROPPED row and once for a new row). Messages,
     * status codes and the re-use of a DROPPED row are unchanged (see
     * EnrollmentCharacterizationTest). The section row is now locked so two students
     * cannot take the last seat at the same time.
     */
    @Transactional
    public Long enroll(Long studentId, Long sectionId) {
        Sections section = enrollmentPolicy.lockSection(sectionId);
        enrollmentPolicy.requireNotEnrolledInCourse(studentId, section.getCourseId());

        Enrollments enrollment = enrollmentsRepository.findByStudentIdAndSectionId(studentId, sectionId)
                .orElseGet(() -> Enrollments.builder().studentId(studentId).sectionId(sectionId).build());
        if (EnrollmentStatus.ENROLLED.equals(enrollment.getStatus())) {
            throw new IllegalStateException("You are already enrolled in this section");
        }
        enrollmentPolicy.requireFreeSeat(section);

        enrollment.setStatus(EnrollmentStatus.ENROLLED);
        enrollment = enrollmentsRepository.save(enrollment);
        billingService.createChargeFor(enrollment);

        // M5 / MR-07: a direct enrollment releases the student's queue places for this course
        waitlistService.releaseEntriesAfterDirectEnrollment(studentId, section.getCourseId());
        return enrollment.getId();
    }

    @Transactional
    public void drop(Long studentId, Long enrollmentId) {
        Enrollments enrollment = enrollmentsRepository.findById(enrollmentId)
                .orElseThrow(() -> new NoSuchElementException("Enrollment not found: " + enrollmentId));

        // Verify this enrollment belongs to the student
        if (!enrollment.getStudentId().equals(studentId)) {
            throw new IllegalStateException("This enrollment does not belong to you");
        }

        if (EnrollmentStatus.DROPPED.equals(enrollment.getStatus())) {
            throw new IllegalStateException("You have already dropped this course");
        }

        boolean sectionStillExists = sectionsRepository.existsById(enrollment.getSectionId());
        if (sectionStillExists) {
            enrollmentPolicy.lockSection(enrollment.getSectionId());
        }
        enrollment.setStatus(EnrollmentStatus.DROPPED);
        enrollmentsRepository.save(enrollment);
        billingService.voidChargeFor(enrollment.getId());

        // M5 / MR-07: the freed seat goes to the first eligible waiting student (WL-06).
        // Same transaction: if promotion fails, the drop is rolled back too (WL-12).
        if (sectionStillExists) {
            waitlistService.promoteWaiting(enrollment.getSectionId());
        }
    }

    public EnrollmentsDTO getById(Long id) {
        Enrollments enrollment = enrollmentsRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Enrollment not found: " + id));
        return toDTO(enrollment);
    }

    public List<EnrollmentsDTO> getByStudentId(Long studentId) {
        return enrollmentsRepository.findByStudentId(studentId).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    public List<EnrollmentsDTO> getActiveByStudentId(Long studentId) {
        return enrollmentsRepository.findByStudentIdAndStatus(studentId, EnrollmentStatus.ENROLLED).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    public List<EnrollmentsDTO> getBySectionId(Long sectionId) {
        return enrollmentsRepository.findBySectionId(sectionId).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    public List<EnrollmentsDTO> getEnrolledBySectionId(Long sectionId) {
        return enrollmentsRepository.findBySectionIdAndStatus(sectionId, EnrollmentStatus.ENROLLED).stream()
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    private EnrollmentsDTO toDTO(Enrollments enrollment) {
        EnrollmentsDTO dto = new EnrollmentsDTO();
        dto.setId(enrollment.getId());
        dto.setStudentId(enrollment.getStudentId());
        dto.setSectionId(enrollment.getSectionId());
        dto.setStatus(enrollment.getStatus());
        tuitionChargeRepository.findByEnrollmentIdAndStatus(enrollment.getId(), ChargeStatus.ACTIVE).stream()
                .findFirst().ifPresent(c -> {
                    dto.setPaymentState(c.getPaymentState().name());
                    dto.setAccess(c.getAccess().name());
                    dto.setFreeLecturesRemaining(c.getFreeLecturesRemaining());
                });

        // Fetch student name
        usersRepository.findById(enrollment.getStudentId()).ifPresent(student -> {
            dto.setStudentName(student.getName());
        });

        // Fetch section and course details
        sectionsRepository.findById(enrollment.getSectionId()).ifPresent(section -> {
            dto.setSemester(section.getSemester());
            dto.setSchedule(section.getSchedule());
            dto.setRoom(section.getRoom());

            // Fetch course details
            coursesRepository.findById(section.getCourseId()).ifPresent(course -> {
                dto.setCourseCode(course.getCode());
                dto.setCourseTitle(course.getTitle());
            });

            // Fetch instructor name
            usersRepository.findById(section.getInstructorId()).ifPresent(instructor -> {
                dto.setInstructorName(instructor.getName());
            });
        });

        return dto;
    }
}
