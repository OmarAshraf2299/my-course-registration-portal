package io.khadijah.smartcoursehub.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** Feature B: figures for the admin Insights page, computed live. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class InsightsDTO {
    private Totals totals;
    private List<SectionLoad> fullSections;
    private List<SectionLoad> topWaitlists;
    private List<CourseFill> courseFill;
    private List<SectionLoad> nearlyFull;

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class Totals {
        private long students, instructors, courses, sections, enrollments, waiting;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class SectionLoad {
        private Long sectionId;
        private String courseCode;
        private String courseTitle;
        private String semester;
        private int capacity;
        private int enrolled;
        private int waiting;
    }

    @Data @NoArgsConstructor @AllArgsConstructor
    public static class CourseFill {
        private Long courseId;
        private String courseCode;
        private String courseTitle;
        private int capacity;
        private int enrolled;
        private double fillPercent;
    }
}
