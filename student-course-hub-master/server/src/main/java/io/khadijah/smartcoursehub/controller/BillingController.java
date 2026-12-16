package io.khadijah.smartcoursehub.controller;

import io.khadijah.smartcoursehub.dto.AdminBillingDTO;
import io.khadijah.smartcoursehub.dto.ApiResponse;
import io.khadijah.smartcoursehub.dto.PaymentDTO;
import io.khadijah.smartcoursehub.dto.StatementDTO;
import io.khadijah.smartcoursehub.service.BillingService;
import io.khadijah.smartcoursehub.service.PaymentService;
import io.khadijah.smartcoursehub.vo.PayVO;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** A student's own statement, demo checkout and receipts. */
@RestController
@RequestMapping("/api/student/billing")
@PreAuthorize("hasRole('STUDENT')")
public class BillingController {
    private final BillingService billing;
    private final PaymentService payments;

    public BillingController(BillingService billing, PaymentService payments) {
        this.billing = billing;
        this.payments = payments;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<StatementDTO>> statement(HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success(billing.statement(userId(request))));
    }

    @PostMapping("/pay")
    public ResponseEntity<ApiResponse<PaymentDTO>> pay(@Valid @RequestBody PayVO vo, HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Payment successful", payments.pay(userId(request), vo)));
    }

    @GetMapping("/receipts/{receiptNumber}")
    public ResponseEntity<ApiResponse<AdminBillingDTO.Receipt>> receipt(@PathVariable String receiptNumber,
                                                                        HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponse.success(payments.receipt(userId(request), receiptNumber)));
    }

    private static Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }
}
