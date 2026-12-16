package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.AdminBillingDTO;
import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.service.PaymentService;
import io.khadijah.smartcoursehub.vo.BillingSettingsVO;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/billing")
@PreAuthorize("hasRole('ADMIN')")
public class AdminBillingController {
    private final PaymentService payments;

    public AdminBillingController(PaymentService payments) {
        this.payments = payments;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<AdminBillingDTO>> overview() {
        return ResponseEntity.ok(ApiResponse.success(payments.overview()));
    }

    @PutMapping("/settings")
    public ResponseEntity<ApiResponse<AdminBillingDTO>> settings(@Valid @RequestBody BillingSettingsVO vo) {
        return ResponseEntity.ok(ApiResponse.success("Billing settings saved", payments.updateSettings(vo)));
    }
}
