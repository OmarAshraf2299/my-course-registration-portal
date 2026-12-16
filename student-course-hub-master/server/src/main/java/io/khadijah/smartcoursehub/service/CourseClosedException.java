package io.khadijah.smartcoursehub.service;

/** A student acting on a course closed for non-payment. Answered with HTTP 402. */
public class CourseClosedException extends RuntimeException {
    public static final String MESSAGE = "This course is closed until you pay";

    public CourseClosedException() {
        super(MESSAGE);
    }
}
