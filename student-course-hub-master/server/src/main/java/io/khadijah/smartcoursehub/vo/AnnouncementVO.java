package io.khadijah.smartcoursehub.vo;

import io.khadijah.smartcoursehub.entity.Audience;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class AnnouncementVO {
    @NotBlank(message = "Title is required")
    @Size(max = 150, message = "Title must be at most 150 characters")
    private String title;

    @NotBlank(message = "Message is required")
    @Size(max = 2000, message = "Message must be at most 2000 characters")
    private String message;

    @NotNull(message = "Audience is required")
    private Audience audience;

    @Future(message = "The end date must be in the future")
    private LocalDateTime endsAt;
}
