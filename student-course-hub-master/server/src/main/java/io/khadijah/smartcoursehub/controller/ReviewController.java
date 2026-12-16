package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.dto.ReviewDTO;
import io.khadijah.smartcoursehub.service.ReviewService;
import io.khadijah.smartcoursehub.vo.ReviewVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReviewController {
    private final ReviewService service;

    public ReviewController(ReviewService service) {
        this.service = service;
    }

    @GetMapping("/api/courses/{courseId}/reviews")
    public ResponseEntity<ApiResponse<ReviewDTO.Summary>> list(@PathVariable Long courseId, HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success(service.forCourse(courseId, userId(request))));
    }

    @PostMapping("/api/student/courses/{courseId}/review")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ApiResponse<ReviewDTO>> save(@PathVariable Long courseId, @Valid @RequestBody ReviewVO vo,
                                                       HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Thanks for your review", service.upsert(userId(request), courseId, vo)));
    }

    @DeleteMapping("/api/student/courses/{courseId}/review")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<ApiResponse<Void>> deleteOwn(@PathVariable Long courseId, HttpServletRequest request) {
        service.deleteOwn(userId(request), courseId);
        return ResponseEntity.ok(ApiResponse.success("Your review was deleted", null));
    }

    @DeleteMapping("/api/admin/reviews/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteAsAdmin(@PathVariable Long id) {
        service.deleteAsAdmin(id);
        return ResponseEntity.ok(ApiResponse.success("Review removed", null));
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }
}
