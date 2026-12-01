package com.cpi.cpi_backend.controller;

import com.cpi.cpi_backend.dto.PartnerApplicationApproveRequest;
import com.cpi.cpi_backend.dto.PartnerApplicationRejectRequest;
import com.cpi.cpi_backend.dto.PartnerApplicationResponse;
import com.cpi.cpi_backend.entity.Coach;
import com.cpi.cpi_backend.service.PartnerApplicationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/partner-applications")
@RequiredArgsConstructor
public class AdminPartnerApplicationController {

    private final PartnerApplicationService partnerApplicationService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getAllApplications(
            @RequestParam(value = "status", required = false) String status
    ) {
        return ResponseEntity.ok(partnerApplicationService.getApplicationsForAdmin(status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PartnerApplicationResponse> getApplicationById(@PathVariable Long id) {
        return ResponseEntity.ok(partnerApplicationService.getApplicationById(id));
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<PartnerApplicationResponse> approveApplication(
            @PathVariable Long id,
            @Valid @RequestBody PartnerApplicationApproveRequest request,
            @AuthenticationPrincipal Coach currentAdmin
    ) {
        Long adminId = currentAdmin != null ? currentAdmin.getId() : null;
        return ResponseEntity.ok(partnerApplicationService.approveApplication(id, request, adminId));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<PartnerApplicationResponse> rejectApplication(
            @PathVariable Long id,
            @RequestBody(required = false) PartnerApplicationRejectRequest request,
            @AuthenticationPrincipal Coach currentAdmin
    ) {
        Long adminId = currentAdmin != null ? currentAdmin.getId() : null;
        return ResponseEntity.ok(partnerApplicationService.rejectApplication(id, request, adminId));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<PartnerApplicationResponse> updateApplicationStage(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Coach currentAdmin
    ) {
        Long adminId = currentAdmin != null ? currentAdmin.getId() : null;
        String stage = body != null ? body.getOrDefault("status", "") : "";
        return ResponseEntity.ok(partnerApplicationService.updateApplicationStage(id, stage, adminId));
    }
}
