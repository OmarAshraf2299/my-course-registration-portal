package io.khadijah.smartcoursehub.service;

/** A test card that the demo bank declines. Answered with HTTP 402. */
public class PaymentDeclinedException extends RuntimeException {
    public PaymentDeclinedException(String reason) {
        super(reason);
    }
}
