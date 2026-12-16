package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.InsightsDTO;
import io.khadijah.smartcoursehub.dto.InsightsDTO.CourseFill;
import io.khadijah.smartcoursehub.dto.InsightsDTO.SectionLoad;
import io.khadijah.smartcoursehub.entity.Courses;
import io.khadijah.smartcoursehub.entity.Enrollments;
import io.khadijah.smartcoursehub.entity.Sections;
import io.khadijah.smartcoursehub.entity.WaitlistEntry;
import io.khadijah.smartcoursehub.entity.WaitlistStatus;
import io.khadijah.smartcoursehub.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Feature B: live figures from the existing tables (no snapshots). */
@Service
public class InsightsService {
    private static final int NEARLY_FULL_SEATS = 5;
    private static final int TOP_WAITLISTS = 5;

    private final UsersRepository users;
    private final CoursesRepository courses;
    private final SectionsRepository sections;
    private final EnrollmentsRepository enrollments;
    private final WaitlistRepository waitlist;

    public InsightsService(UsersRepository users, CoursesRepository courses, SectionsRepository sections,
                           EnrollmentsRepository enrollments, WaitlistRepository waitlist) {
        this.users = users;
        this.courses = courses;
        this.sections = sections;
        this.enrollments = enrollments;
        this.waitlist = waitlist;
    }

    @Transactional(readOnly = true)
    public InsightsDTO compute() {
        Map<Long, Courses> courseById = courses.findAll().stream().collect(Collectors.toMap(Courses::getId, Function.identity()));
        List<Sections> allSections = sections.findAll();
        Map<Long, Long> enrolledBySection = enrollments.findAll().stream().filter(e -> "ENROLLED".equals(e.getStatus()))
                .collect(Collectors.groupingBy(Enrollments::getSectionId, Collectors.counting()));
        Map<Long, Long> waitingBySection = waitlist.findAll().stream().filter(w -> w.getStatus() == WaitlistStatus.WAITING)
                .collect(Collectors.groupingBy(WaitlistEntry::getSectionId, Collectors.counting()));

        List<SectionLoad> loads = allSections.stream().map(s -> {
            Courses c = courseById.get(s.getCourseId());
            return new SectionLoad(s.getId(), c == null ? null : c.getCode(), c == null ? null : c.getTitle(),
                    s.getSemester(), s.getCapacity(), enrolledBySection.getOrDefault(s.getId(), 0L).intValue(),
                    waitingBySection.getOrDefault(s.getId(), 0L).intValue());
        }).toList();

        List<SectionLoad> full = loads.stream().filter(l -> l.getEnrolled() >= l.getCapacity())
                .sorted(Comparator.comparingInt(SectionLoad::getWaiting).reversed()).toList();
        List<SectionLoad> top = loads.stream().filter(l -> l.getWaiting() > 0)
                .sorted(Comparator.comparingInt(SectionLoad::getWaiting).reversed()).limit(TOP_WAITLISTS).toList();
        List<SectionLoad> nearly = loads.stream()
                .filter(l -> l.getEnrolled() < l.getCapacity() && l.getCapacity() - l.getEnrolled() <= NEARLY_FULL_SEATS)
                .sorted(Comparator.comparingInt(l -> l.getCapacity() - l.getEnrolled())).toList();

        Map<Long, Long> courseOfSection = allSections.stream().collect(Collectors.toMap(Sections::getId, Sections::getCourseId));
        Map<Long, int[]> perCourse = new LinkedHashMap<>();
        for (SectionLoad l : loads) {
            Long courseId = courseOfSection.get(l.getSectionId());
            int[] t = perCourse.computeIfAbsent(courseId, k -> new int[2]);
            t[0] += l.getCapacity();
            t[1] += l.getEnrolled();
        }
        List<CourseFill> fill = perCourse.entrySet().stream().filter(e -> courseById.containsKey(e.getKey())).map(e -> {
            Courses c = courseById.get(e.getKey());
            int cap = e.getValue()[0], enr = e.getValue()[1];
            double pct = cap == 0 ? 0 : Math.round(enr * 1000.0 / cap) / 10.0;
            return new CourseFill(c.getId(), c.getCode(), c.getTitle(), cap, enr, pct);
        }).sorted(Comparator.comparingDouble(CourseFill::getFillPercent).reversed()).toList();

        InsightsDTO.Totals totals = new InsightsDTO.Totals(users.findByRole("STUDENT").size(),
                users.findByRole("INSTRUCTOR").size(), courseById.size(), allSections.size(),
                enrolledBySection.values().stream().mapToLong(Long::longValue).sum(),
                waitingBySection.values().stream().mapToLong(Long::longValue).sum());
        return new InsightsDTO(totals, full, top, fill, nearly);
    }
}
