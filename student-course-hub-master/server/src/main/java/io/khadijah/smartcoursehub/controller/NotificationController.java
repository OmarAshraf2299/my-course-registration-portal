package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.dto.NotificationListDTO;
import io.khadijah.smartcoursehub.service.NotificationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Feature A: the bell. Any logged-in user, and only their own rows. */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<NotificationListDTO>> list(@RequestParam(defaultValue = "20") int limit,
                                                                 HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success(service.list(userId(request), limit)));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<ApiResponse<Void>> read(@PathVariable Long id, HttpServletRequest request) {
        service.markRead(userId(request), id);
        return ResponseEntity.ok(ApiResponse.success("Marked as read", null));
    }

    @PostMapping("/read-all")
    public ResponseEntity<ApiResponse<Void>> readAll(HttpServletRequest request) {
        service.markAllRead(userId(request));
        return ResponseEntity.ok(ApiResponse.success("All notifications marked as read", null));
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }
}
