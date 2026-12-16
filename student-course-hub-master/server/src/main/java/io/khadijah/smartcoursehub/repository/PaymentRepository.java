package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.Payment;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    List<Payment> findByStudentIdOrderByCreatedAtDescIdDesc(Long studentId);

    List<Payment> findAllByOrderByCreatedAtDescIdDesc(Pageable page);

    Optional<Payment> findByReceiptNumberAndStudentId(String receiptNumber, Long studentId);

    boolean existsByStudentId(Long studentId);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.studentId = :studentId AND p.status = 'SUCCEEDED'")
    BigDecimal sumSucceeded(@Param("studentId") Long studentId);
}
