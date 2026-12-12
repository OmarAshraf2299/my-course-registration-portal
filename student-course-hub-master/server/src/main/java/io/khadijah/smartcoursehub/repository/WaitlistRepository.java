package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.WaitlistEntry;
import io.khadijah.smartcoursehub.entity.WaitlistStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface WaitlistRepository extends JpaRepository<WaitlistEntry, Long> {

    List<WaitlistEntry> findBySectionIdAndStatusOrderByIdAsc(Long sectionId, WaitlistStatus status);

    List<WaitlistEntry> findByStudentIdOrderByIdDesc(Long studentId);

    boolean existsByStudentIdAndSectionIdAndStatus(Long studentId, Long sectionId, WaitlistStatus status);

    long countBySectionIdAndStatus(Long sectionId, WaitlistStatus status);

    /** Position = how many WAITING entries in the same section joined at or before this one. */
    @Query("SELECT COUNT(w) FROM WaitlistEntry w WHERE w.sectionId = :sectionId AND w.status = :status AND w.id <= :entryId")
    long countAheadInclusive(@Param("sectionId") Long sectionId, @Param("status") WaitlistStatus status,
                             @Param("entryId") Long entryId);

    @Query("SELECT w FROM WaitlistEntry w, Sections s WHERE w.sectionId = s.id AND w.studentId = :studentId "
            + "AND s.courseId = :courseId AND w.status = :status")
    List<WaitlistEntry> findByStudentAndCourseAndStatus(@Param("studentId") Long studentId,
                                                        @Param("courseId") Long courseId,
                                                        @Param("status") WaitlistStatus status);

    @Modifying
    @Query("DELETE FROM WaitlistEntry w WHERE w.sectionId = :sectionId")
    void deleteBySectionId(@Param("sectionId") Long sectionId);
}
