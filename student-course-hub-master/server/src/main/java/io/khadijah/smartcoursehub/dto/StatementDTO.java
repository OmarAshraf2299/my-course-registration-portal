package io.khadijah.smartcoursehub.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

/** A student's account: what they owe (balance), any credit, every charge and every payment attempt. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class StatementDTO {
    private BigDecimal balance;
    private BigDecimal credit;
    private String currency;
    private BigDecimal ratePerCreditHour;
    private List<ChargeDTO> charges;
    private List<PaymentDTO> payments;
}
