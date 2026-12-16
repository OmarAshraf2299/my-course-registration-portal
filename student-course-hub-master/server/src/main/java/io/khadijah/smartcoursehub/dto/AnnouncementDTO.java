package io.khadijah.smartcoursehub.dto;

import io.khadijah.smartcoursehub.entity.Announcement;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AnnouncementDTO {
    private Long id;
    private String title;
    private String message;
    private String audience;
    private LocalDateTime endsAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static AnnouncementDTO from(Announcement a) {
        return new AnnouncementDTO(a.getId(), a.getTitle(), a.getMessage(), a.getAudience().name(), a.getEndsAt(),
                a.getCreatedAt(), a.getUpdatedAt());
    }
}
