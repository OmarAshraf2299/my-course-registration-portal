package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.WaitlistEntryDTO;
import io.khadijah.smartcoursehub.entity.EnrollmentStatus;
import io.khadijah.smartcoursehub.entity.Enrollments;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.entity.WaitlistEntry;
import io.khadijah.smartcoursehub.entity.WaitlistStatus;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.SectionsRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import io.khadijah.smartcoursehub.repository.WaitlistRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;

/**
 * M5 / MR-07: waiting list for full sections.
 *
 * Rules (acceptance criteria WL-01..WL-12 from Milestone 2):
 * - a student may join only when the section is full, is not already in the course,
 *   and is not already waiting for that section (no duplicates);
 * - the queue is first come, first served (entry id order);
 * - whenever seats open (a drop, or an admin raises the capacity) the earliest
 *   ELIGIBLE student is enrolled automatically; ineligible entries are SKIPPED
 *   with a reason so they never block the queue;
 * - every change runs under a row lock on the section and inside the caller's
 *   transaction, so a failure rolls the whole operation back.
 */
@Service
public class WaitlistService {

    static final String NOT_FULL = "Seats are still available in this section. Please enroll directly.";
    static final String ALREADY_WAITING = "You are already on the waiting list for this section.";

    private final WaitlistRepository waitlistRepository;
    private final EnrollmentsRepository enrollmentsRepository;
    private final SectionsRepository sectionsRepository;
    private final CoursesRepository coursesRepository;
    private final UsersRepository usersRepository;
    private final EnrollmentPolicy policy;
    private final NotificationService notifications;
    private final BillingService billing;

    public WaitlistService(WaitlistRepository waitlistRepository, EnrollmentsRepository enrollmentsRepository,
                           SectionsRepository sectionsRepository, CoursesRepository coursesRepository,
                           UsersRepository usersRepository, EnrollmentPolicy policy,
                           NotificationService notifications, BillingService billing) {
        this.notifications = notifications;
        this.billing = billing;
        this.waitlistRepository = waitlistRepository;
        this.enrollmentsRepository = enrollmentsRepository;
        this.sectionsRepository = sectionsRepository;
        this.coursesRepository = coursesRepository;
        this.usersRepository = usersRepository;
        this.policy = policy;
    }

    @Transactional
    public WaitlistEntryDTO join(Long studentId, Long sectionId) {
        policy.requireActiveStudent(studentId);
        Sections section = policy.lockSection(sectionId);
        policy.requireNotEnrolledInCourse(studentId, section.getCourseId());
        if (waitlistRepository.existsByStudentIdAndSectionIdAndStatus(studentId, sectionId, WaitlistStatus.WAITING)) {
            throw new IllegalStateException(ALREADY_WAITING);
        }
        if (!policy.isFull(section)) {
            throw new IllegalStateException(NOT_FULL);
        }
        LocalDateTime now = LocalDateTime.now();
        WaitlistEntry entry = waitlistRepository.save(WaitlistEntry.builder()
                .studentId(studentId).sectionId(sectionId).status(WaitlistStatus.WAITING)
                .joinedAt(now).updatedAt(now)
                .statusNote("Waiting for a seat. You will be enrolled automatically when one opens.")
                .build());
        return toDTO(entry);
    }

    @Transactional
    public void cancel(Long studentId, Long entryId) {
        WaitlistEntry entry = waitlistRepository.findById(entryId)
                .orElseThrow(() -> new NoSuchElementException("Waiting-list entry not found: " + entryId));
        if (!entry.getStudentId().equals(studentId)) {
            throw new IllegalStateException("This waiting-list entry does not belong to you");
        }
        if (entry.getStatus() != WaitlistStatus.WAITING) {
            throw new IllegalStateException("This waiting-list entry is no longer active");
        }
        policy.lockSection(entry.getSectionId());
        close(entry, WaitlistStatus.CANCELLED, "You left the waiting list.");
    }

    /**
     * Fills every free seat in the section from the front of its queue.
     * Called after a drop and after an admin increases capacity.
     *
     * @return the entries that were promoted (empty when the queue is empty or no seat is free)
     */
    @Transactional
    public List<WaitlistEntry> promoteWaiting(Long sectionId) {
        Sections section = policy.lockSection(sectionId);
        List<WaitlistEntry> promoted = new ArrayList<>();
        long free = policy.freeSeats(section);
        for (WaitlistEntry entry : waitlistRepository.findBySectionIdAndStatusOrderByIdAsc(sectionId, WaitlistStatus.WAITING)) {
            if (free <= 0) {
                break;
            }
            String reason = ineligibleReason(entry.getStudentId(), section);
            if (reason != null) {
                close(entry, WaitlistStatus.SKIPPED, reason);
                continue;
            }
            enrollFromWaitlist(entry.getStudentId(), sectionId);
            close(entry, WaitlistStatus.PROMOTED, "A seat opened and you were enrolled automatically.");
            closeOtherEntriesForCourse(entry.getStudentId(), section.getCourseId(), entry.getId(),
                    "You were enrolled in another section of this course.");
            promoted.add(entry);
            notifyPromoted(entry.getStudentId(), section);
            free--;
        }
        return promoted;
    }

    /** Queued until the promotion commits; a rolled-back promotion notifies nobody. */
    private void notifyPromoted(Long studentId, Sections section) {
        String code = coursesRepository.findById(section.getCourseId()).map(c -> c.getCode()).orElse("your course");
        notifications.notifyAfterCommit(studentId, io.khadijah.smartcoursehub.entity.NotificationType.WAITLIST_PROMOTED,
                "Enrolled from the waiting list",
                "A seat opened in " + code + " and you were enrolled automatically.", "/student/enrollments");
    }

    /** When a student enrolls in a course directly, their queue places for that course are released. */
    @Transactional
    public void releaseEntriesAfterDirectEnrollment(Long studentId, Long courseId) {
        closeOtherEntriesForCourse(studentId, courseId, null, "You enrolled in this course directly.");
    }

    @Transactional
    public void deleteForSection(Long sectionId) {
        waitlistRepository.deleteBySectionId(sectionId);
    }

    public List<WaitlistEntryDTO> getForStudent(Long studentId) {
        return waitlistRepository.findByStudentIdOrderByIdDesc(studentId).stream().map(this::toDTO).toList();
    }

    public List<WaitlistEntryDTO> getQueueForSection(Long sectionId) {
        sectionsRepository.findById(sectionId)
                .orElseThrow(() -> new NoSuchElementException("Section not found: " + sectionId));
        return waitlistRepository.findBySectionIdAndStatusOrderByIdAsc(sectionId, WaitlistStatus.WAITING)
                .stream().map(this::toDTO).toList();
    }

    public int waitingCount(Long sectionId) {
        return (int) waitlistRepository.countBySectionIdAndStatus(sectionId, WaitlistStatus.WAITING);
    }

    // ---------------------------------------------------------------- helpers

    private String ineligibleReason(Long studentId, Sections section) {
        if (!policy.isActiveStudent(studentId)) {
            return "Skipped: the account is no longer an active student account.";
        }
        if (policy.isEnrolledInCourse(studentId, section.getCourseId())) {
            return "Skipped: you are already enrolled in this course.";
        }
        return null;
    }

    private void enrollFromWaitlist(Long studentId, Long sectionId) {
        Enrollments enrollment = enrollmentsRepository.findByStudentIdAndSectionId(studentId, sectionId)
                .orElseGet(() -> Enrollments.builder().studentId(studentId).sectionId(sectionId).build());
        enrollment.setStatus(EnrollmentStatus.ENROLLED);
        billing.createChargeFor(enrollmentsRepository.save(enrollment));
    }

    private void closeOtherEntriesForCourse(Long studentId, Long courseId, Long keepId, String note) {
        for (WaitlistEntry other : waitlistRepository.findByStudentAndCourseAndStatus(studentId, courseId, WaitlistStatus.WAITING)) {
            if (!other.getId().equals(keepId)) {
                close(other, WaitlistStatus.CANCELLED, note);
            }
        }
    }

    private void close(WaitlistEntry entry, WaitlistStatus status, String note) {
        entry.setStatus(status);
        entry.setStatusNote(note);
        entry.setUpdatedAt(LocalDateTime.now());
        waitlistRepository.save(entry);
    }

    private WaitlistEntryDTO toDTO(WaitlistEntry entry) {
        WaitlistEntryDTO dto = new WaitlistEntryDTO();
        dto.setId(entry.getId());
        dto.setStudentId(entry.getStudentId());
        dto.setSectionId(entry.getSectionId());
        dto.setStatus(entry.getStatus().name());
        dto.setStatusNote(entry.getStatusNote());
        dto.setJoinedAt(entry.getJoinedAt());
        dto.setUpdatedAt(entry.getUpdatedAt());
        dto.setWaitingCount(waitingCount(entry.getSectionId()));
        if (entry.getStatus() == WaitlistStatus.WAITING) {
            dto.setPosition((int) waitlistRepository.countAheadInclusive(entry.getSectionId(), WaitlistStatus.WAITING, entry.getId()));
        }
        usersRepository.findById(entry.getStudentId()).ifPresent(u -> {
            dto.setStudentName(u.getName());
            dto.setStudentEmail(u.getEmail());
        });
        sectionsRepository.findById(entry.getSectionId()).ifPresent(section -> {
            dto.setSemester(section.getSemester());
            dto.setSchedule(section.getSchedule());
            coursesRepository.findById(section.getCourseId()).ifPresent(c -> {
                dto.setCourseCode(c.getCode());
                dto.setCourseTitle(c.getTitle());
            });
            usersRepository.findById(section.getInstructorId()).ifPresent(i -> dto.setInstructorName(i.getName()));
        });
        return dto;
    }
}
