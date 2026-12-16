package io.khadijah.smartcoursehub.vo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.ToString;

import java.math.BigDecimal;

/** A demo checkout request. Card number and CVC are never stored or logged (excluded from toString). */
@Data
public class PayVO {
    @NotBlank(message = "Cardholder name is required")
    @Size(max = 100, message = "Cardholder name must be at most 100 characters")
    private String cardholderName;

    @NotBlank(message = "Card number is required")
    @ToString.Exclude
    private String cardNumber;

    @NotBlank(message = "Expiry date is required")
    private String expiry;

    @NotBlank(message = "CVC is required")
    @ToString.Exclude
    private String cvc;

    @NotNull(message = "Amount is required")
    private BigDecimal expectedAmount;
}
