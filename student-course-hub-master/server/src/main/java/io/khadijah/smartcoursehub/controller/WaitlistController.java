package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.dto.WaitlistEntryDTO;
import io.khadijah.smartcoursehub.service.WaitlistService;
import io.khadijah.smartcoursehub.vo.WaitlistJoinVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** M5 / MR-07: student waiting-list endpoints. The student id always comes from the JWT, never the request body. */
@RestController
@RequestMapping("/api/student/waitlist")
@PreAuthorize("hasRole('STUDENT')")
public class WaitlistController {

    private final WaitlistService waitlistService;

    public WaitlistController(WaitlistService waitlistService) {
        this.waitlistService = waitlistService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<WaitlistEntryDTO>> join(@Valid @RequestBody WaitlistJoinVO vO, HttpServletRequest request) {
        Long studentId = (Long) request.getAttribute("userId");
        WaitlistEntryDTO entry = waitlistService.join(studentId, vO.getSectionId());
        return ResponseEntity.ok(ApiResponse.success(
                "You joined the waiting list. Your position is " + entry.getPosition() + ".", entry));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<WaitlistEntryDTO>>> mine(HttpServletRequest request) {
        Long studentId = (Long) request.getAttribute("userId");
        return ResponseEntity.ok(ApiResponse.success(waitlistService.getForStudent(studentId)));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<Void>> cancel(@PathVariable Long id, HttpServletRequest request) {
        Long studentId = (Long) request.getAttribute("userId");
        waitlistService.cancel(studentId, id);
        return ResponseEntity.ok(ApiResponse.success("You left the waiting list.", null));
    }
}
