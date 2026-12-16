package io.khadijah.smartcoursehub;

import io.khadijah.smartcoursehub.entity.Notification;
import io.khadijah.smartcoursehub.entity.NotificationType;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.NotificationRepository;
import io.khadijah.smartcoursehub.service.NotificationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Feature A: the notifications bell's backend. Not @Transactional: after-commit hooks must really fire. */
class NotificationFeatureTest extends FeatureTestBase {
    @Autowired NotificationRepository notifications;
    @Autowired NotificationService notificationService;
    @Autowired TransactionTemplate tx;

    private Notification seed(Users u, String title, int minutesAgo) {
        return notifications.save(Notification.builder().userId(u.getId()).type(NotificationType.ANNOUNCEMENT)
                .title(title).message("m").link("/student").readFlag(false)
                .createdAt(LocalDateTime.now().minusMinutes(minutesAgo)).build());
    }

    @Test @DisplayName("a user sees only their own notifications, newest first, with the unread count")
    void listReturnsOwnNewestFirstWithUnreadCount() throws Exception {
        Users a = user("nf-a", "STUDENT"), b = user("nf-b", "STUDENT");
        seed(a, "old", 30); seed(a, "newest", 1); seed(a, "middle", 10); seed(b, "not mine", 0);
        doGet("/api/notifications?limit=20", a).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount").value(3))
                .andExpect(jsonPath("$.data.items.length()").value(3))
                .andExpect(jsonPath("$.data.items[0].title").value("newest"))
                .andExpect(jsonPath("$.data.items[2].title").value("old"));
    }

    @Test @DisplayName("marking someone else's notification as read is 404")
    void markReadOfOtherUsersNotificationIs404() throws Exception {
        Users a = user("nf-a", "STUDENT"), b = user("nf-b", "STUDENT");
        Notification theirs = seed(b, "theirs", 0);
        doPost("/api/notifications/" + theirs.getId() + "/read", a, null).andExpect(status().isNotFound());
        assertThat(notifications.findById(theirs.getId()).orElseThrow().getReadFlag()).isFalse();
        doPost("/api/notifications/" + theirs.getId() + "/read", b, null).andExpect(status().isOk());
        assertThat(notifications.findById(theirs.getId()).orElseThrow().getReadFlag()).isTrue();
    }

    @Test @DisplayName("read-all clears the unread count")
    void readAllClearsUnreadCount() throws Exception {
        Users a = user("nf-a", "INSTRUCTOR");
        seed(a, "1", 2); seed(a, "2", 1);
        doPost("/api/notifications/read-all", a, null).andExpect(status().isOk());
        doGet("/api/notifications", a).andExpect(jsonPath("$.data.unreadCount").value(0))
                .andExpect(jsonPath("$.data.items.length()").value(2));
    }

    @Test @DisplayName("a notification queued in a transaction that rolls back is never written")
    void notifyAfterCommitSkipsOnRollback() {
        Users a = user("nf-a", "STUDENT");
        assertThatThrownBy(() -> tx.executeWithoutResult(s -> {
            notificationService.notifyAfterCommit(a.getId(), NotificationType.GRADE_POSTED, "t", "m", "/student");
            throw new IllegalStateException("boom");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(notifications.countByUserIdAndReadFlagFalse(a.getId())).isZero();

        tx.executeWithoutResult(s ->
                notificationService.notifyAfterCommit(a.getId(), NotificationType.GRADE_POSTED, "t", "m", "/student"));
        assertThat(notifications.countByUserIdAndReadFlagFalse(a.getId())).isEqualTo(1);
    }

    @Test @DisplayName("without a login the notifications endpoint is refused")
    void anonymousIsRejected() throws Exception {
        doGet("/api/notifications", null).andExpect(status().isForbidden());
    }
}
