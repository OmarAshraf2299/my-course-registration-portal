package io.khadijah.smartcoursehub.dto;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/** M5 / MR-07: what a student (or admin) sees about one waiting-list entry. */
@Data
public class WaitlistEntryDTO implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long id;
    private Long studentId;
    private String studentName;
    private String studentEmail;
    private Long sectionId;
    private String courseCode;
    private String courseTitle;
    private String semester;
    private String schedule;
    private String instructorName;
    private String status;
    /** 1-based place in the queue; only set while the entry is WAITING. */
    private Integer position;
    /** Total students currently waiting for this section. */
    private Integer waitingCount;
    private String statusNote;
    private LocalDateTime joinedAt;
    private LocalDateTime updatedAt;
}
