package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.service.CardValidator;
import io.khadijah.smartcoursehub.service.CardValidator.CardCheck;
import io.khadijah.smartcoursehub.vo.PayVO;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The demo checkout accepts only the published test cards. Plain unit test: no Spring. */
class CardValidatorTest {
    private final CardValidator validator = new CardValidator();
    private static final String FUTURE = YearMonth.now().plusYears(2).format(DateTimeFormatter.ofPattern("MM/yy"));

    private static PayVO card(String number, String expiry, String cvc) {
        PayVO vo = new PayVO();
        vo.setCardholderName("Sara Hassan");
        vo.setCardNumber(number);
        vo.setExpiry(expiry);
        vo.setCvc(cvc);
        return vo;
    }

    @Test @DisplayName("4242 4242 4242 4242 is approved as a Visa ending 4242")
    void successCard() {
        CardCheck c = validator.validate(card("4242 4242 4242 4242", FUTURE, "123"));
        assertThat(c.brand()).isEqualTo("Visa");
        assertThat(c.last4()).isEqualTo("4242");
        assertThat(c.declineReason()).isNull();
    }

    @Test @DisplayName("the decline test cards are declined with their reasons")
    void declineCards() {
        assertThat(validator.validate(card("4000000000000002", FUTURE, "123")).declineReason())
                .isEqualTo("Your card was declined");
        CardCheck funds = validator.validate(card("4000 0000 0000 9995", FUTURE, "1234"));
        assertThat(funds.declineReason()).isEqualTo("Insufficient funds");
        assertThat(funds.last4()).isEqualTo("9995");
    }

    @Test @DisplayName("a real-looking card that is not a test card is refused")
    void nonTestCard() {
        assertThatThrownBy(() -> validator.validate(card("5555555555554444", FUTURE, "123")))
                .isInstanceOf(IllegalStateException.class).hasMessage("This is a demo: please use a test card");
    }

    @Test @DisplayName("a number failing the Luhn check is invalid")
    void luhnFailure() {
        assertThatThrownBy(() -> validator.validate(card("4242424242424241", FUTURE, "123")))
                .isInstanceOf(IllegalStateException.class).hasMessage("Card number is invalid");
        assertThatThrownBy(() -> validator.validate(card("4242-abc", FUTURE, "123")))
                .isInstanceOf(IllegalStateException.class).hasMessage("Card number is invalid");
    }

    @Test @DisplayName("an expiry in the past, or month 13, is refused")
    void expiry() {
        String past = YearMonth.now().minusMonths(1).format(DateTimeFormatter.ofPattern("MM/yy"));
        assertThatThrownBy(() -> validator.validate(card("4242424242424242", past, "123")))
                .isInstanceOf(IllegalStateException.class).hasMessage("Card has expired");
        assertThatThrownBy(() -> validator.validate(card("4242424242424242", "13/30", "123")))
                .isInstanceOf(IllegalStateException.class).hasMessage("Expiry date is invalid");
        String thisMonth = YearMonth.now().format(DateTimeFormatter.ofPattern("MM/yy"));
        assertThat(validator.validate(card("4242424242424242", thisMonth, "123")).declineReason()).isNull();
    }

    @Test @DisplayName("a 2-digit CVC is refused")
    void cvc() {
        assertThatThrownBy(() -> validator.validate(card("4242424242424242", FUTURE, "12")))
                .isInstanceOf(IllegalStateException.class).hasMessage("CVC is invalid");
    }
}
