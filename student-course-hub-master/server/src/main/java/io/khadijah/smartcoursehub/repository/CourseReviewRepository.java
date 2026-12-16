package io.khadijah.smartcoursehub.repository;

import io.khadijah.smartcoursehub.entity.CourseReview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CourseReviewRepository extends JpaRepository<CourseReview, Long> {

    List<CourseReview> findByCourseIdOrderByUpdatedAtDescIdDesc(Long courseId);

    Optional<CourseReview> findByCourseIdAndStudentId(Long courseId, Long studentId);

    /** One row per course: [courseId, average rating, review count]. */
    @Query("SELECT r.courseId, AVG(r.rating), COUNT(r) FROM CourseReview r WHERE r.courseId IN :courseIds GROUP BY r.courseId")
    List<Object[]> summarize(@Param("courseIds") Collection<Long> courseIds);
}
