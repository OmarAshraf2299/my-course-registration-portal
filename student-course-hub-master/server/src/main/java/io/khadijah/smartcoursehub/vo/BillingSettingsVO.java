package io.khadijah.smartcoursehub.vo;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class BillingSettingsVO {
    @NotNull(message = "Rate is required")
    @DecimalMin(value = "0", inclusive = false, message = "Rate must be greater than 0")
    @DecimalMax(value = "100000", message = "Rate must be at most 100000")
    private BigDecimal ratePerCreditHour;

    @NotNull(message = "Currency is required")
    @Pattern(regexp = "[A-Z]{3}", message = "Currency must be 3 capital letters, e.g. EGP")
    private String currency;
}
