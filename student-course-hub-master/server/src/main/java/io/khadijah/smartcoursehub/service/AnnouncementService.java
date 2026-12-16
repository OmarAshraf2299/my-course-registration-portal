package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.AnnouncementDTO;
import io.khadijah.smartcoursehub.entity.Announcement;
import io.khadijah.smartcoursehub.entity.Audience;
import io.khadijah.smartcoursehub.entity.NotificationType;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.AnnouncementRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import io.khadijah.smartcoursehub.vo.AnnouncementVO;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class AnnouncementService {
    private final AnnouncementRepository repository;
    private final UsersRepository users;
    private final NotificationService notifications;

    public AnnouncementService(AnnouncementRepository repository, UsersRepository users,
                               NotificationService notifications) {
        this.repository = repository;
        this.users = users;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<AnnouncementDTO> all() {
        return repository.findAllByOrderByCreatedAtDescIdDesc().stream().map(AnnouncementDTO::from).toList();
    }

    /** Active announcements for a role: ALL plus the role's own; admins see every active one. */
    @Transactional(readOnly = true)
    public List<AnnouncementDTO> activeFor(String role) {
        EnumSet<Audience> audiences = switch (role == null ? "" : role) {
            case "ADMIN" -> EnumSet.allOf(Audience.class);
            case "STUDENT" -> EnumSet.of(Audience.ALL, Audience.STUDENT);
            case "INSTRUCTOR" -> EnumSet.of(Audience.ALL, Audience.INSTRUCTOR);
            default -> EnumSet.of(Audience.ALL);
        };
        return repository.findActive(audiences, LocalDateTime.now()).stream().map(AnnouncementDTO::from).toList();
    }

    @Transactional
    public AnnouncementDTO create(AnnouncementVO vo, Long adminId) {
        LocalDateTime now = LocalDateTime.now();
        Announcement a = repository.save(Announcement.builder().title(vo.getTitle().trim()).message(vo.getMessage().trim())
                .audience(vo.getAudience()).endsAt(vo.getEndsAt()).createdBy(adminId)
                .createdAt(now).updatedAt(now).build());
        String preview = a.getMessage().length() <= 140 ? a.getMessage() : a.getMessage().substring(0, 140);
        if (a.getAudience() != Audience.INSTRUCTOR) {
            notifications.notifyManyAfterCommit(enabledIds("STUDENT"), NotificationType.ANNOUNCEMENT,
                    a.getTitle(), preview, "/student");
        }
        if (a.getAudience() != Audience.STUDENT) {
            notifications.notifyManyAfterCommit(enabledIds("INSTRUCTOR"), NotificationType.ANNOUNCEMENT,
                    a.getTitle(), preview, "/instructor");
        }
        return AnnouncementDTO.from(a);
    }

    /** Edits never re-send notifications. */
    @Transactional
    public AnnouncementDTO update(Long id, AnnouncementVO vo) {
        Announcement a = find(id);
        a.setTitle(vo.getTitle().trim());
        a.setMessage(vo.getMessage().trim());
        a.setAudience(vo.getAudience());
        a.setEndsAt(vo.getEndsAt());
        a.setUpdatedAt(LocalDateTime.now());
        return AnnouncementDTO.from(a);
    }

    @Transactional
    public void delete(Long id) {
        repository.delete(find(id));
    }

    private Announcement find(Long id) {
        return repository.findById(id).orElseThrow(() -> new NoSuchElementException("Announcement not found"));
    }

    private List<Long> enabledIds(String role) {
        return users.findByRoleAndEnabled(role, true).stream().map(Users::getId).toList();
    }
}
