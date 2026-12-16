package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.service.SiteContentService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Branding text for the Sign In and Create Account pages. Needs no login. */
@RestController
public class PublicContentController {
    private final SiteContentService content;

    public PublicContentController(SiteContentService content) {
        this.content = content;
    }

    @GetMapping("/api/public/site-content")
    public ResponseEntity<ApiResponse<Map<String, String>>> branding() {
        return ResponseEntity.ok(ApiResponse.success(content.getBranding()));
    }
}
