package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.AnnouncementDTO;
import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.service.AnnouncementService;
import io.khadijah.smartcoursehub.vo.AnnouncementVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class AnnouncementController {
    private final AnnouncementService service;

    public AnnouncementController(AnnouncementService service) {
        this.service = service;
    }

    /** Active announcements for the caller's role (any logged-in user). */
    @GetMapping("/api/announcements")
    public ResponseEntity<ApiResponse<List<AnnouncementDTO>>> active(HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success(service.activeFor((String) request.getAttribute("userRole"))));
    }

    @GetMapping("/api/admin/announcements")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<AnnouncementDTO>>> all() {
        return ResponseEntity.ok(ApiResponse.success(service.all()));
    }

    @PostMapping("/api/admin/announcements")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AnnouncementDTO>> create(@Valid @RequestBody AnnouncementVO vo,
                                                               HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Announcement published",
                service.create(vo, (Long) request.getAttribute("userId"))));
    }

    @PutMapping("/api/admin/announcements/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AnnouncementDTO>> update(@PathVariable Long id, @Valid @RequestBody AnnouncementVO vo) {
        return ResponseEntity.ok(ApiResponse.success("Announcement updated", service.update(id, vo)));
    }

    @DeleteMapping("/api/admin/announcements/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok(ApiResponse.success("Announcement deleted", null));
    }
}
