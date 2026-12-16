package io.khadijah.smartcoursehub.dto;

import io.khadijah.smartcoursehub.entity.Notification;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class NotificationDTO {
    private Long id;
    private String type;
    private String title;
    private String message;
    private String link;
    private boolean read;
    private LocalDateTime createdAt;

    public static NotificationDTO from(Notification n) {
        return new NotificationDTO(n.getId(), n.getType().name(), n.getTitle(), n.getMessage(), n.getLink(),
                Boolean.TRUE.equals(n.getReadFlag()), n.getCreatedAt());
    }
}
