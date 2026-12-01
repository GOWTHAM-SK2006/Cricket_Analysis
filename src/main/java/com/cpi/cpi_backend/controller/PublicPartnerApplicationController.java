package com.cpi.cpi_backend.controller;

import com.cpi.cpi_backend.dto.PartnerApplicationResponse;
import com.cpi.cpi_backend.dto.PartnerApplicationSubmitRequest;
import com.cpi.cpi_backend.service.PartnerApplicationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/public/partner-applications")
@RequiredArgsConstructor
public class PublicPartnerApplicationController {

    private final PartnerApplicationService partnerApplicationService;

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return request.getRemoteAddr();
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> submitApplication(
            @Valid @RequestBody PartnerApplicationSubmitRequest request,
            HttpServletRequest httpRequest
    ) {
        PartnerApplicationResponse saved = partnerApplicationService.submitApplication(
                request,
                resolveClientIp(httpRequest)
        );

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("id", saved.getId());
        body.put("applicationCode", saved.getApplicationCode());
        body.put("clubName", saved.getClubName());
        body.put("status", saved.getStatus());
        body.put("submittedAt", saved.getSubmittedAt());
        body.put("message", "Your CPI Partnership Application has been submitted successfully and is pending review.");
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @PostMapping(value = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadLogo(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest httpRequest
    ) {
        Map<String, Object> result = partnerApplicationService.handleSecureLogoUpload(
                file,
                resolveClientIp(httpRequest)
        );
        return ResponseEntity.ok(result);
    }
}
