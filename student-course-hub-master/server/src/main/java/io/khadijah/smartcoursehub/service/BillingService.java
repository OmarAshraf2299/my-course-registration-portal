package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.ChargeDTO;
import io.khadijah.smartcoursehub.dto.PaymentDTO;
import io.khadijah.smartcoursehub.dto.StatementDTO;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Tuition charges follow enrollments: a charge (credit hours × the current rate) is created on
 * enrollment or promotion and voided on drop. Balance = active charges − successful payments;
 * money already paid for a dropped course stays as credit and pays new charges automatically.
 */
@Service
public class BillingService {
    public static final String RATE_KEY = "billing.ratePerCreditHour";
    public static final String CURRENCY_KEY = "billing.currency";
    public static final int FREE_LECTURES = 2;

    private final TuitionChargeRepository charges;
    private final PaymentRepository payments;
    private final EnrollmentsRepository enrollments;
    private final SectionsRepository sections;
    private final CoursesRepository courses;
    private final SiteContentService settings;
    private final GraceService grace;

    public BillingService(TuitionChargeRepository charges, PaymentRepository payments, EnrollmentsRepository enrollments,
                          SectionsRepository sections, CoursesRepository courses, SiteContentService settings,
                          GraceService grace) {
        this.grace = grace;
        this.charges = charges;
        this.payments = payments;
        this.enrollments = enrollments;
        this.sections = sections;
        this.courses = courses;
        this.settings = settings;
    }

    public BigDecimal currentRate() {
        return new BigDecimal(settings.get(RATE_KEY));
    }

    public String currentCurrency() {
        return settings.get(CURRENCY_KEY);
    }

    /** Creates the charge for an ENROLLED enrollment unless it already has an active one. */
    @Transactional
    public void createChargeFor(Enrollments e) {
        if (charges.existsByEnrollmentIdAndStatus(e.getId(), ChargeStatus.ACTIVE)) return;
        Sections section = sections.findById(e.getSectionId()).orElse(null);
        if (section == null) return;
        Courses course = courses.findById(section.getCourseId()).orElse(null);
        if (course == null) return;
        int hours = course.getCreditHours() == null ? 0 : course.getCreditHours();
        BigDecimal rate = currentRate();
        charges.save(TuitionCharge.builder().studentId(e.getStudentId()).enrollmentId(e.getId())
                .courseId(course.getId()).sectionId(section.getId()).semester(section.getSemester())
                .creditHours(hours).ratePerCreditHour(rate)
                .amount(rate.multiply(BigDecimal.valueOf(hours)).setScale(2, RoundingMode.HALF_UP))
                .currency(currentCurrency()).status(ChargeStatus.ACTIVE).paymentState(PaymentState.UNPAID)
                .freeLecturesRemaining(FREE_LECTURES).access(CourseAccess.OPEN).createdAt(LocalDateTime.now()).build());
        settle(e.getStudentId());
    }

    @Transactional
    public void voidChargeFor(Long enrollmentId) {
        List<TuitionCharge> voided = charges.findByEnrollmentIdAndStatus(enrollmentId, ChargeStatus.ACTIVE);
        voided.forEach(this::voidCharge);
        settleEach(voided);
    }

    @Transactional
    public void voidChargesForSection(Long sectionId) {
        List<TuitionCharge> voided = charges.findBySectionIdAndStatus(sectionId, ChargeStatus.ACTIVE);
        voided.forEach(this::voidCharge);
        settleEach(voided);
    }

    /** Money paid for a voided charge becomes credit, which may now cover the student's other charges. */
    private void settleEach(List<TuitionCharge> voided) {
        voided.stream().map(TuitionCharge::getStudentId).distinct().forEach(this::settle);
    }

    private void voidCharge(TuitionCharge c) {
        c.setStatus(ChargeStatus.VOID);
        c.setVoidedAt(LocalDateTime.now());
        charges.save(c);
    }

    /** Positive = the student owes money; negative = the student has credit. */
    @Transactional(readOnly = true)
    public BigDecimal balance(Long studentId) {
        return charges.sumActive(studentId).subtract(payments.sumSucceeded(studentId));
    }

    /** When nothing is owed, every active unpaid charge becomes PAID and its course reopens. */
    @Transactional
    public void settle(Long studentId) {
        if (balance(studentId).signum() > 0) return;
        LocalDateTime now = LocalDateTime.now();
        for (TuitionCharge c : charges.findByStudentIdAndStatus(studentId, ChargeStatus.ACTIVE)) {
            if (c.getPaymentState() == PaymentState.UNPAID) {
                c.setPaymentState(PaymentState.PAID);
                c.setAccess(CourseAccess.OPEN);
                c.setPaidAt(now);
                charges.save(c);
            }
        }
    }

    @Transactional(readOnly = true)
    public boolean hasBillingRecords(Long studentId) {
        return charges.existsByStudentId(studentId) || payments.existsByStudentId(studentId);
    }

    @Transactional
    public StatementDTO statement(Long studentId) {
        settle(studentId);
        grace.refreshStudent(studentId);
        BigDecimal raw = balance(studentId);
        List<TuitionCharge> list = charges.findByStudentIdOrderByCreatedAtAscIdAsc(studentId);
        List<ChargeDTO> chargeDTOs = toDTOs(list);
        List<PaymentDTO> paymentDTOs = payments.findByStudentIdOrderByCreatedAtDescIdDesc(studentId).stream()
                .map(PaymentDTO::from).toList();
        return new StatementDTO(raw.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP),
                raw.negate().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP), currentCurrency(), currentRate(),
                chargeDTOs, paymentDTOs);
    }

    public List<ChargeDTO> toDTOs(List<TuitionCharge> list) {
        Map<Long, Courses> byId = courses.findAllById(list.stream().map(TuitionCharge::getCourseId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Courses::getId, Function.identity()));
        return list.stream().map(c -> {
            Courses course = byId.get(c.getCourseId());
            return new ChargeDTO(c.getId(), c.getEnrollmentId(), c.getCourseId(), c.getSectionId(),
                    course == null ? null : course.getCode(), course == null ? null : course.getTitle(), c.getSemester(),
                    c.getCreditHours(), c.getRatePerCreditHour(), c.getAmount(), c.getCurrency(), c.getStatus().name(),
                    c.getPaymentState().name(), c.getFreeLecturesRemaining(), c.getAccess().name(), c.getCreatedAt(),
                    c.getVoidedAt(), c.getPaidAt());
        }).toList();
    }

    /** One charge per ENROLLED enrollment that has no active charge yet. Safe to run on every start-up. */
    @Transactional
    public int backfillExistingEnrollments() {
        int created = 0;
        Set<Long> students = new HashSet<>();
        for (Enrollments e : enrollments.findAll()) {
            if (!"ENROLLED".equals(e.getStatus())) continue;
            if (charges.existsByEnrollmentIdAndStatus(e.getId(), ChargeStatus.ACTIVE)) continue;
            long before = charges.count();
            createChargeFor(e);
            if (charges.count() > before) {
                created++;
                students.add(e.getStudentId());
            }
        }
        students.forEach(this::settle);
        return created;
    }
}
