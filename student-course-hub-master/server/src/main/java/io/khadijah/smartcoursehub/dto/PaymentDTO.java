package io.khadijah.smartcoursehub.dto;

import io.khadijah.smartcoursehub.entity.Payment;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PaymentDTO {
    private Long id;
    private Long studentId;
    private BigDecimal amount;
    private String currency;
    private String status;
    private String declineReason;
    private String cardBrand;
    private String cardLast4;
    private String cardholderName;
    private String receiptNumber;
    private LocalDateTime createdAt;

    public static PaymentDTO from(Payment p) {
        return new PaymentDTO(p.getId(), p.getStudentId(), p.getAmount(), p.getCurrency(), p.getStatus().name(),
                p.getDeclineReason(), p.getCardBrand(), p.getCardLast4(), p.getCardholderName(), p.getReceiptNumber(),
                p.getCreatedAt());
    }
}
