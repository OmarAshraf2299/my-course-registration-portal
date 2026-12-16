package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.vo.PayVO;
import org.springframework.stereotype.Component;

import java.time.YearMonth;
import java.util.Map;

/**
 * Demo checkout: only the published test cards are accepted, and no money ever moves.
 * 4242… is approved; 4000…0002 and 4000…9995 are declined. Anything else is refused.
 */
@Component
public class CardValidator {

    public record CardCheck(String brand, String last4, String declineReason) {}

    private static final Map<String, String> TEST_CARDS = Map.of(
            "4242424242424242", "",
            "4000000000000002", "Your card was declined",
            "4000000000009995", "Insufficient funds");

    public CardCheck validate(PayVO vo) {
        String number = vo.getCardNumber() == null ? "" : vo.getCardNumber().replaceAll("[\\s-]", "");
        if (!number.matches("\\d{12,19}") || !luhn(number)) throw new IllegalStateException("Card number is invalid");
        if (!TEST_CARDS.containsKey(number)) throw new IllegalStateException("This is a demo: please use a test card");
        checkExpiry(vo.getExpiry());
        if (vo.getCvc() == null || !vo.getCvc().trim().matches("\\d{3,4}")) throw new IllegalStateException("CVC is invalid");
        String reason = TEST_CARDS.get(number);
        return new CardCheck(brand(number), number.substring(number.length() - 4), reason.isEmpty() ? null : reason);
    }

    private static void checkExpiry(String expiry) {
        String e = expiry == null ? "" : expiry.trim();
        if (!e.matches("\\d{2}\\s*/\\s*\\d{2}")) throw new IllegalStateException("Expiry date is invalid");
        String[] parts = e.split("/");
        int month = Integer.parseInt(parts[0].trim()), year = 2000 + Integer.parseInt(parts[1].trim());
        if (month < 1 || month > 12) throw new IllegalStateException("Expiry date is invalid");
        if (YearMonth.of(year, month).isBefore(YearMonth.now())) throw new IllegalStateException("Card has expired");
    }

    private static String brand(String number) {
        return switch (number.charAt(0)) {
            case '4' -> "Visa";
            case '5' -> "Mastercard";
            default -> "Card";
        };
    }

    private static boolean luhn(String number) {
        int sum = 0;
        boolean dbl = false;
        for (int i = number.length() - 1; i >= 0; i--) {
            int d = number.charAt(i) - '0';
            if (dbl) { d *= 2; if (d > 9) d -= 9; }
            sum += d;
            dbl = !dbl;
        }
        return sum % 10 == 0;
    }
}
