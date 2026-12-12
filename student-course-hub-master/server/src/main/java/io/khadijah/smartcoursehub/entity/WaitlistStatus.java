package io.khadijah.smartcoursehub.entity;

/** M5 / MR-07: lifecycle of one waiting-list entry. */
public enum WaitlistStatus {
    /** In the queue for a full section. */
    WAITING,
    /** A seat opened and the student was enrolled automatically. */
    PROMOTED,
    /** The student left the queue (or enrolled in the course another way). */
    CANCELLED,
    /** The student was no longer eligible when a seat opened, so the next student was served. */
    SKIPPED
}
