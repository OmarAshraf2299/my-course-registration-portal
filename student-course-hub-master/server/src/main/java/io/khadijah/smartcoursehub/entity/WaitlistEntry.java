package io.khadijah.smartcoursehub.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import lombok.experimental.SuperBuilder;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * M5 / MR-07: one student's place in a full section's waiting list.
 * Queue order is the generated id (first come, first served); a student who
 * cancels and rejoins gets a new entry at the end of the queue.
 */
@Entity
@Getter
@Setter
@ToString
@SuperBuilder
@NoArgsConstructor
@Table(name = "waitlist_entries", indexes = {
        @Index(name = "idx_waitlist_section_status", columnList = "section_id,status"),
        @Index(name = "idx_waitlist_student", columnList = "student_id")
})
public class WaitlistEntry implements Serializable {

    private static final long serialVersionUID = 1L;

    @Id
    @Column(name = "id", nullable = false)
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "section_id", nullable = false)
    private Long sectionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 16)
    private WaitlistStatus status;

    @Column(name = "joined_at", nullable = false)
    private LocalDateTime joinedAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    /** Plain-language reason shown to the student, e.g. why they were promoted or skipped. */
    @Column(name = "status_note", length = 255)
    private String statusNote;
}
