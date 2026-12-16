package io.khadijah.smartcoursehub.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChargeDTO {
    private Long id;
    private Long enrollmentId;
    private Long courseId;
    private Long sectionId;
    private String courseCode;
    private String courseTitle;
    private String semester;
    private Integer creditHours;
    private BigDecimal ratePerCreditHour;
    private BigDecimal amount;
    private String currency;
    private String status;
    private String paymentState;
    private Integer freeLecturesRemaining;
    private String access;
    private LocalDateTime createdAt;
    private LocalDateTime voidedAt;
    private LocalDateTime paidAt;
}
