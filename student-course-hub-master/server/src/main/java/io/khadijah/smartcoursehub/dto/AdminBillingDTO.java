package io.khadijah.smartcoursehub.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminBillingDTO {
    private BigDecimal rate;
    private String currency;
    private boolean currencyLocked;
    private BigDecimal collected;
    private BigDecimal outstanding;
    private List<StudentRow> students;
    private List<PaymentDTO> recentPayments;

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class StudentRow {
        private Long studentId;
        private String name;
        private String email;
        private int creditHours;
        private BigDecimal charged;
        private BigDecimal paid;
        private BigDecimal balance;
        private List<CourseRow> courses;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CourseRow {
        private String courseCode;
        private String paymentState;
        private Integer freeLecturesRemaining;
        private String access;
    }

    /** GET /api/student/billing/receipts/{number} */
    @Data @NoArgsConstructor @AllArgsConstructor
    public static class Receipt {
        private PaymentDTO payment;
        private String studentName;
        private String studentEmail;
        private List<ChargeDTO> charges;
    }
}
