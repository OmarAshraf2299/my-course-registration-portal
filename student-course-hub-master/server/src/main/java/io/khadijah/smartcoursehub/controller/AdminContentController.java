package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.service.SiteContentService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/site-content")
@PreAuthorize("hasRole('ADMIN')")
public class AdminContentController {
    private final SiteContentService content;

    public AdminContentController(SiteContentService content) {
        this.content = content;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, String>>> get() {
        return ResponseEntity.ok(ApiResponse.success(content.getBranding()));
    }

    @PutMapping
    public ResponseEntity<ApiResponse<Map<String, String>>> update(@RequestBody Map<String, String> changes) {
        return ResponseEntity.ok(ApiResponse.success("Site content saved", content.updateBranding(changes)));
    }
}
