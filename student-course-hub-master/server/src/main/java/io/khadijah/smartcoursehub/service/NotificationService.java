package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.NotificationDTO;
import io.khadijah.smartcoursehub.dto.NotificationListDTO;
import io.khadijah.smartcoursehub.entity.Notification;
import io.khadijah.smartcoursehub.entity.NotificationType;
import io.khadijah.smartcoursehub.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Collection;
import java.util.List;
import java.util.NoSuchElementException;

/**
 * Feature A. Notifications are queued until the caller's transaction commits, then written in a
 * transaction of their own; a rolled-back action therefore never notifies anyone, and a failed
 * write is logged and skipped instead of breaking the action.
 */
@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final NotificationRepository repository;
    private final NotificationWriter writer;

    public NotificationService(NotificationRepository repository, NotificationWriter writer) {
        this.repository = repository;
        this.writer = writer;
    }

    public void notifyAfterCommit(Long userId, NotificationType type, String title, String message, String link) {
        notifyManyAfterCommit(List.of(userId), type, title, message, link);
    }

    public void notifyManyAfterCommit(Collection<Long> userIds, NotificationType type, String title, String message,
                                      String link) {
        if (userIds == null || userIds.isEmpty()) return;
        List<Long> ids = List.copyOf(userIds);
        Runnable write = () -> {
            try {
                writer.write(ids, type, title, message, link);
            } catch (RuntimeException e) {
                log.warn("Could not write {} notification for {} user(s): {}", type, ids.size(), e.getMessage());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    write.run();
                }
            });
        } else {
            write.run();
        }
    }

    @Transactional(readOnly = true)
    public NotificationListDTO list(Long userId, int limit) {
        int size = Math.max(1, Math.min(limit, 50));
        List<NotificationDTO> items = repository.findByUserIdOrderByCreatedAtDescIdDesc(userId, PageRequest.of(0, size))
                .stream().map(NotificationDTO::from).toList();
        return new NotificationListDTO(items, repository.countByUserIdAndReadFlagFalse(userId));
    }

    @Transactional
    public void markRead(Long userId, Long id) {
        Notification n = repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new NoSuchElementException("Notification not found"));
        n.setReadFlag(true);
    }

    @Transactional
    public void markAllRead(Long userId) {
        repository.markAllRead(userId);
    }
}
