package io.khadijah.smartcoursehub.dto;

import lombok.Data;
import java.io.Serializable;

@Data
public class SectionsDTO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long id;
    private Long courseId;
    private String courseCode;
    private String courseTitle;
    private String courseDescription;
    private Integer creditHours;
    private Long instructorId;
    private String instructorName;
    private String semester;
    private Integer capacity;
    private Integer enrolledCount;
    private Integer availableSeats;
    /** M5 / MR-07: students currently on this section's waiting list. */
    private Integer waitingCount;
    /** Feature D: the course's average star rating (null when unreviewed) and number of reviews. */
    private Double averageRating;
    private Long reviewCount;
    private String room;
    private String schedule;
}
