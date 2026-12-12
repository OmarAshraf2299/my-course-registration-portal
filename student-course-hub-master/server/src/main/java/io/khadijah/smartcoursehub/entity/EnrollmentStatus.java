package io.khadijah.smartcoursehub.entity;

/**
 * M5 / MR-06 (preventive): one home for the enrollment status values that were
 * repeated as string literals across services and queries.
 */
public final class EnrollmentStatus {
    public static final String ENROLLED = "ENROLLED";
    public static final String DROPPED = "DROPPED";

    private EnrollmentStatus() {
    }
}
