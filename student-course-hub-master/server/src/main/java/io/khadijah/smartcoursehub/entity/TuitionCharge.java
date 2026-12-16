package io.khadijah.smartcoursehub.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.Builder;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * The fee for one enrollment: credit hours × the rate in force when the student enrolled.
 * Starts UNPAID with 2 free lectures; the course closes when they run out unpaid.
 */
@Entity
@org.hibernate.annotations.DynamicUpdate
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@Table(name = "tuition_charges", indexes = {
        @Index(name = "idx_charges_student", columnList = "student_id"),
        @Index(name = "idx_charges_enrollment", columnList = "enrollment_id"),
        @Index(name = "idx_charges_section", columnList = "section_id")
})
public class TuitionCharge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "enrollment_id", nullable = false)
    private Long enrollmentId;

    @Column(name = "course_id", nullable = false)
    private Long courseId;

    @Column(name = "section_id", nullable = false)
    private Long sectionId;

    @Column(name = "semester", length = 50)
    private String semester;

    @Column(name = "credit_hours", nullable = false)
    private Integer creditHours;

    @Column(name = "rate_per_credit_hour", nullable = false, precision = 10, scale = 2)
    private BigDecimal ratePerCreditHour;

    @Column(name = "amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency", nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 8)
    private ChargeStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_state", nullable = false, length = 8)
    private PaymentState paymentState;

    @Builder.Default
    @Column(name = "free_lectures_remaining", nullable = false)
    private Integer freeLecturesRemaining = 2;

    @Enumerated(EnumType.STRING)
    @Column(name = "access", nullable = false, length = 8)
    private CourseAccess access;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "voided_at")
    private LocalDateTime voidedAt;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;
}
