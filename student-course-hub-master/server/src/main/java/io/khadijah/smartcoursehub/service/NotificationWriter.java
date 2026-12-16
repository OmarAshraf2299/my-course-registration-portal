package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.entity.Notification;
import io.khadijah.smartcoursehub.entity.NotificationType;
import io.khadijah.smartcoursehub.repository.NotificationRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;

/** Writes notifications in their own transaction, so a failure here never undoes the action that caused it. */
@Component
public class NotificationWriter {
    private final NotificationRepository repository;

    public NotificationWriter(NotificationRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void write(Collection<Long> userIds, NotificationType type, String title, String message, String link) {
        LocalDateTime now = LocalDateTime.now();
        for (Long userId : userIds) {
            repository.save(Notification.builder().userId(userId).type(type).title(cut(title, 150))
                    .message(cut(message, 1000)).link(cut(link, 255)).readFlag(false).createdAt(now).build());
        }
    }

    private static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}
