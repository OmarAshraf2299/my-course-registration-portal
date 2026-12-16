package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.Announcement;
import io.khadijah.smartcoursehub.entity.Audience;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

    List<Announcement> findAllByOrderByCreatedAtDescIdDesc();

    @Query("SELECT a FROM Announcement a WHERE a.audience IN :audiences AND (a.endsAt IS NULL OR a.endsAt > :now) "
            + "ORDER BY a.createdAt DESC, a.id DESC")
    List<Announcement> findActive(@Param("audiences") Collection<Audience> audiences, @Param("now") LocalDateTime now);
}
