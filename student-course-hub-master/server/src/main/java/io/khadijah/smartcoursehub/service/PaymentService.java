package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.AdminBillingDTO;
import io.khadijah.smartcoursehub.dto.AdminBillingDTO.CourseRow;
import io.khadijah.smartcoursehub.dto.AdminBillingDTO.StudentRow;
import io.khadijah.smartcoursehub.dto.ChargeDTO;
import io.khadijah.smartcoursehub.dto.PaymentDTO;
import io.khadijah.smartcoursehub.entity.*;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.PaymentRepository;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import io.khadijah.smartcoursehub.vo.BillingSettingsVO;
import io.khadijah.smartcoursehub.vo.PayVO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Demo card payments (always the full balance), receipts, and the admin billing view. */
@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final BillingService billing;
    private final CardValidator cards;
    private final PaymentRepository payments;
    private final TuitionChargeRepository charges;
    private final UsersRepository users;
    private final CoursesRepository courses;
    private final SiteContentService settings;
    private final NotificationService notifications;

    public PaymentService(BillingService billing, CardValidator cards, PaymentRepository payments,
                          TuitionChargeRepository charges, UsersRepository users, CoursesRepository courses,
                          SiteContentService settings, NotificationService notifications) {
        this.billing = billing;
        this.cards = cards;
        this.payments = payments;
        this.charges = charges;
        this.users = users;
        this.courses = courses;
        this.settings = settings;
        this.notifications = notifications;
    }

    /** A declined card is recorded (no rollback) and answered with 402. */
    @Transactional(noRollbackFor = PaymentDeclinedException.class)
    public PaymentDTO pay(Long studentId, PayVO vo) {
        Users student = users.findByIdForUpdate(studentId).orElseThrow(() -> new NoSuchElementException("User not found"));
        BigDecimal balance = billing.balance(studentId);
        if (balance.signum() <= 0) throw new IllegalStateException("You have nothing to pay");
        if (vo.getExpectedAmount() == null || vo.getExpectedAmount().compareTo(balance) != 0) {
            throw new IllegalStateException("Your balance changed. Please review it and pay again.");
        }
        CardValidator.CardCheck card = cards.validate(vo);
        String currency = billing.currentCurrency();
        Payment p = Payment.builder().studentId(studentId).amount(balance.setScale(2, RoundingMode.HALF_UP))
                .currency(currency).cardBrand(card.brand()).cardLast4(card.last4())
                .cardholderName(vo.getCardholderName().trim()).createdAt(LocalDateTime.now()).build();
        if (card.declineReason() != null) {
            p.setStatus(PaymentStatus.DECLINED);
            p.setDeclineReason(card.declineReason());
            payments.save(p);
            log.info("Demo payment declined for student {} ({} ending {})", studentId, card.brand(), card.last4());
            throw new PaymentDeclinedException(card.declineReason());
        }
        p.setStatus(PaymentStatus.SUCCEEDED);
        p = payments.save(p);
        p.setReceiptNumber(String.format("RCPT-%d-%06d", p.getCreatedAt().getYear(), p.getId()));
        payments.save(p);
        billing.settle(studentId);
        log.info("Demo payment {} succeeded for student {} ({} ending {})", p.getReceiptNumber(), studentId,
                card.brand(), card.last4());
        notifications.notifyAfterCommit(student.getId(), NotificationType.PAYMENT_RECEIVED, "Payment received",
                p.getAmount().toPlainString() + " " + currency + " paid. Receipt " + p.getReceiptNumber() + ".",
                "/student/payments");
        return PaymentDTO.from(p);
    }

    /**
     * A receipt lists the courses its payment settled: charges marked paid from the moment of
     * this payment until the student's next successful payment.
     */
    @Transactional(readOnly = true)
    public AdminBillingDTO.Receipt receipt(Long studentId, String receiptNumber) {
        Payment p = payments.findByReceiptNumberAndStudentId(receiptNumber, studentId)
                .orElseThrow(() -> new NoSuchElementException("Receipt not found"));
        LocalDateTime from = p.getCreatedAt();
        LocalDateTime until = payments.findByStudentIdOrderByCreatedAtDescIdDesc(studentId).stream()
                .filter(x -> x.getStatus() == PaymentStatus.SUCCEEDED && x.getId() > p.getId())
                .map(Payment::getCreatedAt).min(Comparator.naturalOrder()).orElse(LocalDateTime.MAX);
        List<TuitionCharge> covered = charges.findByStudentIdOrderByCreatedAtAscIdAsc(studentId).stream()
                .filter(c -> c.getPaidAt() != null && !c.getPaidAt().isBefore(from) && c.getPaidAt().isBefore(until))
                .toList();
        Users u = users.findById(studentId).orElseThrow();
        return new AdminBillingDTO.Receipt(PaymentDTO.from(p), u.getName(), u.getEmail(), billing.toDTOs(covered));
    }

    @Transactional(readOnly = true)
    public AdminBillingDTO overview() {
        List<TuitionCharge> active = charges.findByStatus(ChargeStatus.ACTIVE);
        List<Payment> all = payments.findAll();
        Map<Long, List<TuitionCharge>> chargesByStudent = active.stream().collect(Collectors.groupingBy(TuitionCharge::getStudentId));
        Map<Long, BigDecimal> paidByStudent = all.stream().filter(p -> p.getStatus() == PaymentStatus.SUCCEEDED)
                .collect(Collectors.groupingBy(Payment::getStudentId,
                        Collectors.reducing(BigDecimal.ZERO, Payment::getAmount, BigDecimal::add)));
        Set<Long> studentIds = new TreeSet<>(chargesByStudent.keySet());
        studentIds.addAll(paidByStudent.keySet());
        Map<Long, Users> userById = users.findAllById(studentIds).stream().collect(Collectors.toMap(Users::getId, Function.identity()));
        Map<Long, String> codeById = courses.findAll().stream().collect(Collectors.toMap(c -> c.getId(), c -> c.getCode()));

        BigDecimal outstanding = BigDecimal.ZERO;
        List<StudentRow> rows = new ArrayList<>();
        for (Long id : studentIds) {
            List<TuitionCharge> mine = chargesByStudent.getOrDefault(id, List.of());
            BigDecimal charged = mine.stream().map(TuitionCharge::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal paid = paidByStudent.getOrDefault(id, BigDecimal.ZERO);
            BigDecimal balance = charged.subtract(paid);
            if (balance.signum() > 0) outstanding = outstanding.add(balance);
            Users u = userById.get(id);
            rows.add(new StudentRow(id, u == null ? null : u.getName(), u == null ? null : u.getEmail(),
                    mine.stream().mapToInt(TuitionCharge::getCreditHours).sum(), charged, paid, balance,
                    mine.stream().map(c -> new CourseRow(codeById.get(c.getCourseId()), c.getPaymentState().name(),
                            c.getFreeLecturesRemaining(), c.getAccess().name())).toList()));
        }
        rows.sort(Comparator.comparing(StudentRow::getBalance).reversed());
        BigDecimal collected = paidByStudent.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        List<PaymentDTO> recent = payments.findAllByOrderByCreatedAtDescIdDesc(PageRequest.of(0, 20)).stream()
                .map(PaymentDTO::from).toList();
        return new AdminBillingDTO(billing.currentRate(), billing.currentCurrency(), charges.count() > 0,
                collected, outstanding, rows, recent);
    }

    /** The rate applies to new charges only; the currency is locked once any charge exists. */
    @Transactional
    public AdminBillingDTO updateSettings(BillingSettingsVO vo) {
        if (!vo.getCurrency().equals(billing.currentCurrency()) && charges.count() > 0) {
            throw new IllegalStateException("Currency cannot change after charges exist");
        }
        settings.put(BillingService.RATE_KEY, vo.getRatePerCreditHour().stripTrailingZeros().toPlainString());
        settings.put(BillingService.CURRENCY_KEY, vo.getCurrency());
        return overview();
    }
}
