package io.khadijah.smartcoursehub.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReviewDTO {
    private Long id;
    private Long courseId;
    private Long studentId;
    private String studentName;
    private Integer rating;
    private String comment;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private boolean mine;

    /** GET /api/courses/{id}/reviews */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Summary {
        private Double averageRating;
        private long reviewCount;
        private List<ReviewDTO> reviews;
    }
}
