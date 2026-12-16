package io.khadijah.smartcoursehub.service;

import io.khadijah.smartcoursehub.dto.ReviewDTO;
import io.khadijah.smartcoursehub.entity.CourseReview;
import io.khadijah.smartcoursehub.entity.Users;
import io.khadijah.smartcoursehub.repository.CourseReviewRepository;
import io.khadijah.smartcoursehub.repository.CoursesRepository;
import io.khadijah.smartcoursehub.repository.EnrollmentsRepository;
import io.khadijah.smartcoursehub.repository.UsersRepository;
import io.khadijah.smartcoursehub.vo.ReviewVO;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

/** Feature D: reviews. Only a student currently enrolled in the course may write or change one. */
@Service
public class ReviewService {
    private final CourseReviewRepository repository;
    private final EnrollmentsRepository enrollments;
    private final CoursesRepository courses;
    private final UsersRepository users;

    public ReviewService(CourseReviewRepository repository, EnrollmentsRepository enrollments,
                         CoursesRepository courses, UsersRepository users) {
        this.repository = repository;
        this.enrollments = enrollments;
        this.courses = courses;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public ReviewDTO.Summary forCourse(Long courseId, Long viewerId) {
        requireCourse(courseId);
        List<CourseReview> list = repository.findByCourseIdOrderByUpdatedAtDescIdDesc(courseId);
        Map<Long, String> names = new HashMap<>();
        users.findAllById(list.stream().map(CourseReview::getStudentId).toList())
                .forEach(u -> names.put(u.getId(), u.getName()));
        List<ReviewDTO> dtos = list.stream().map(r -> toDTO(r, names.get(r.getStudentId()), viewerId)).toList();
        Double avg = list.isEmpty() ? null
                : round1(list.stream().mapToInt(CourseReview::getRating).average().orElse(0));
        return new ReviewDTO.Summary(avg, list.size(), dtos);
    }

    @Transactional
    public ReviewDTO upsert(Long studentId, Long courseId, ReviewVO vo) {
        requireCourse(courseId);
        if (!enrollments.existsByStudentIdAndCourseIdAndStatus(studentId, courseId, "ENROLLED")) {
            throw new IllegalStateException("You can only review a course you are currently enrolled in.");
        }
        LocalDateTime now = LocalDateTime.now();
        String comment = vo.getComment() == null || vo.getComment().isBlank() ? null : vo.getComment().trim();
        CourseReview r = repository.findByCourseIdAndStudentId(courseId, studentId)
                .orElseGet(() -> CourseReview.builder().courseId(courseId).studentId(studentId).createdAt(now).build());
        r.setRating(vo.getRating());
        r.setComment(comment);
        r.setUpdatedAt(now);
        r = repository.save(r);
        String name = users.findById(studentId).map(Users::getName).orElse(null);
        return toDTO(r, name, studentId);
    }

    /** A student may delete their own review at any time, even after dropping the course. */
    @Transactional
    public void deleteOwn(Long studentId, Long courseId) {
        CourseReview r = repository.findByCourseIdAndStudentId(courseId, studentId)
                .orElseThrow(() -> new NoSuchElementException("You have not reviewed this course"));
        repository.delete(r);
    }

    @Transactional
    public void deleteAsAdmin(Long reviewId) {
        repository.delete(repository.findById(reviewId)
                .orElseThrow(() -> new NoSuchElementException("Review not found")));
    }

    /** courseId → {average, count}, in one grouped query. Courses without reviews are absent. */
    @Transactional(readOnly = true)
    public Map<Long, double[]> summaryFor(Collection<Long> courseIds) {
        Map<Long, double[]> result = new HashMap<>();
        if (courseIds == null || courseIds.isEmpty()) return result;
        for (Object[] row : repository.summarize(new HashSet<>(courseIds))) {
            result.put((Long) row[0], new double[]{round1(((Number) row[1]).doubleValue()), ((Number) row[2]).doubleValue()});
        }
        return result;
    }

    private void requireCourse(Long courseId) {
        if (!courses.existsById(courseId)) throw new NoSuchElementException("Course not found: " + courseId);
    }

    private static double round1(double v) {
        return Math.round(v * 10) / 10.0;
    }

    private static ReviewDTO toDTO(CourseReview r, String name, Long viewerId) {
        return new ReviewDTO(r.getId(), r.getCourseId(), r.getStudentId(), name, r.getRating(), r.getComment(),
                r.getCreatedAt(), r.getUpdatedAt(), r.getStudentId().equals(viewerId));
    }
}
