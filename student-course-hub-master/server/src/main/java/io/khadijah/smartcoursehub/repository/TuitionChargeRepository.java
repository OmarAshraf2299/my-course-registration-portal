package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.ChargeStatus;
import io.khadijah.smartcoursehub.entity.PaymentState;
import io.khadijah.smartcoursehub.entity.TuitionCharge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface TuitionChargeRepository extends JpaRepository<TuitionCharge, Long> {

    List<TuitionCharge> findByStudentIdOrderByCreatedAtAscIdAsc(Long studentId);

    List<TuitionCharge> findByStudentIdAndStatus(Long studentId, ChargeStatus status);

    List<TuitionCharge> findByEnrollmentIdAndStatus(Long enrollmentId, ChargeStatus status);

    List<TuitionCharge> findBySectionIdAndStatus(Long sectionId, ChargeStatus status);

    List<TuitionCharge> findByStatusAndPaymentState(ChargeStatus status, PaymentState paymentState);

    List<TuitionCharge> findByStatus(ChargeStatus status);

    boolean existsByEnrollmentIdAndStatus(Long enrollmentId, ChargeStatus status);

    boolean existsByStudentId(Long studentId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM TuitionCharge c WHERE c.id = :id")
    java.util.Optional<TuitionCharge> findByIdForUpdate(@Param("id") Long id);

    long count();

    @Query("SELECT COALESCE(SUM(c.amount), 0) FROM TuitionCharge c WHERE c.studentId = :studentId AND c.status = 'ACTIVE'")
    BigDecimal sumActive(@Param("studentId") Long studentId);
}
