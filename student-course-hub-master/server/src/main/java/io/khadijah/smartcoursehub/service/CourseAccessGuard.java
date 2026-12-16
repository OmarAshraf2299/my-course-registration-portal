package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.entity.ChargeStatus;
import io.khadijah.smartcoursehub.entity.CourseAccess;
import io.khadijah.smartcoursehub.entity.TuitionCharge;
import io.khadijah.smartcoursehub.repository.TuitionChargeRepository;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.stream.Collectors;

/** Which of a student's sections are closed for non-payment (their content is hidden). */
@Component
public class CourseAccessGuard {
    private final TuitionChargeRepository charges;

    public CourseAccessGuard(TuitionChargeRepository charges) {
        this.charges = charges;
    }

    public Set<Long> closedSectionIds(Long studentId) {
        return charges.findByStudentIdAndStatus(studentId, ChargeStatus.ACTIVE).stream()
                .filter(c -> c.getAccess() == CourseAccess.CLOSED).map(TuitionCharge::getSectionId)
                .collect(Collectors.toSet());
    }

    public boolean isClosed(Long studentId, Long sectionId) {
        return closedSectionIds(studentId).contains(sectionId);
    }

    /** For student actions on one course: answered with 402. */
    public void requireOpen(Long studentId, Long sectionId) {
        if (isClosed(studentId, sectionId)) throw new CourseClosedException();
    }
}
