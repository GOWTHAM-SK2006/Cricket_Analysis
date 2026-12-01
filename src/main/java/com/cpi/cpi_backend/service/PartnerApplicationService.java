package com.cpi.cpi_backend.service;

import com.cpi.cpi_backend.dto.PartnerApplicationApproveRequest;
import com.cpi.cpi_backend.dto.PartnerApplicationRejectRequest;
import com.cpi.cpi_backend.dto.PartnerApplicationResponse;
import com.cpi.cpi_backend.dto.PartnerApplicationSubmitRequest;
import com.cpi.cpi_backend.entity.PartnerApplication;
import com.cpi.cpi_backend.entity.PartnerApplicationStatus;
import com.cpi.cpi_backend.repository.ClubRepository;
import com.cpi.cpi_backend.repository.CoachRepository;
import com.cpi.cpi_backend.repository.PartnerApplicationRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class PartnerApplicationService {

    private final PartnerApplicationRepository applicationRepository;
    private final ClubRepository clubRepository;
    private final CoachRepository coachRepository;
    private final ObjectMapper objectMapper;

    @Value("${supabase.url:${SUPABASE_URL:}}")
    private String supabaseUrl;

    @Value("${supabase.service.key:${SUPABASE_SERVICE_ROLE_KEY:}}")
    private String supabaseServiceKey;

    @Value("${supabase.logo.bucket:player-photos}")
    private String supabaseBucket;

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final long MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

    private static final Set<PartnerApplicationStatus> ACTIVE_OPEN_STATUSES = Set.of(
            PartnerApplicationStatus.PENDING_APPROVAL,
            PartnerApplicationStatus.UNDER_REVIEW,
            PartnerApplicationStatus.QUOTATION_SENT,
            PartnerApplicationStatus.PAYMENT_PENDING,
            PartnerApplicationStatus.APPROVED
    );

    private static final Set<String> ALLOWED_PLANS = Set.of(
            "Free Trial", "Plus", "Pro", "Custom / Enterprise"
    );

    private static final Set<String> ALLOWED_ORG_TYPES = Set.of(
            "Cricket Academy", "Cricket Club", "Professional Team", "Other"
    );

    private static final Set<String> ALLOWED_DESIGNATIONS = Set.of(
            "Owner", "Director", "Head Coach", "Manager", "Other"
    );

    // Simple sliding-window IP rate limiter for public endpoints
    private final Map<String, Deque<Long>> submitRateWindow = new ConcurrentHashMap<>();
    private final Map<String, Deque<Long>> uploadRateWindow = new ConcurrentHashMap<>();

    public void checkRateLimit(String clientIp, boolean isUpload) {
        String key = (clientIp != null && !clientIp.isBlank()) ? clientIp.trim() : "unknown";
        Map<String, Deque<Long>> store = isUpload ? uploadRateWindow : submitRateWindow;
        int maxRequests = isUpload ? 15 : 5;
        long windowMs = 15 * 60 * 1000L; // 15 minutes
        long now = System.currentTimeMillis();

        Deque<Long> timestamps = store.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && (now - timestamps.peekFirst()) > windowMs) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many requests from your network. Please wait a few minutes and try again."
                );
            }
            timestamps.addLast(now);
        }
    }

    public Map<String, Object> handleSecureLogoUpload(MultipartFile file, String clientIp) {
        checkRateLimit(clientIp, true);

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select an image file to upload.");
        }
        if (file.getSize() > MAX_LOGO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Club logo file size must not exceed 2 MB.");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unable to read uploaded logo file.");
        }

        String detectedMime = detectImageMimeByMagicBytes(bytes);
        if (detectedMime == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid image file. Only PNG, JPG/JPEG, and WebP images are permitted."
            );
        }
        if (!contentType.isEmpty() && !contentType.startsWith("image/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file MIME type.");
        }
        if (contentType.contains("svg")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "SVG uploads are not permitted for security reasons.");
        }

        String ext = switch (detectedMime) {
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> "jpg";
        };

        // Upload to Supabase Storage if server credentials are configured
        String publicUrl = tryUploadToSupabaseStorage(bytes, detectedMime, ext);
        if (publicUrl == null) {
            publicUrl = "data:" + detectedMime + ";base64," + Base64.getEncoder().encodeToString(bytes);
        }

        return Map.of(
                "logoUrl", publicUrl,
                "mimeType", detectedMime,
                "sizeBytes", bytes.length
        );
    }

    private String detectImageMimeByMagicBytes(byte[] data) {
        if (data == null || data.length < 12) return null;
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((data[0] & 0xFF) == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47) {
            return "image/png";
        }
        // JPEG: FF D8 FF
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        // WebP: "RIFF" .... "WEBP"
        if (data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    private String tryUploadToSupabaseStorage(byte[] bytes, String mimeType, String ext) {
        if (supabaseUrl == null || supabaseUrl.isBlank() || supabaseUrl.contains("xyzcompany.supabase.co")
                || supabaseServiceKey == null || supabaseServiceKey.isBlank()) {
            return null;
        }
        try {
            String base = supabaseUrl.endsWith("/") ? supabaseUrl.substring(0, supabaseUrl.length() - 1) : supabaseUrl;
            String objectPath = "club-logos/partner_" + System.currentTimeMillis() + "_" + generateRandomSuffix(6) + "." + ext;
            String uploadEndpoint = base + "/storage/v1/object/" + supabaseBucket + "/" + objectPath;

            HttpHeaders headers = new HttpHeaders();
            headers.set("Authorization", "Bearer " + supabaseServiceKey);
            headers.set("apikey", supabaseServiceKey);
            headers.setContentType(MediaType.parseMediaType(mimeType));
            headers.set("x-upsert", "true");

            HttpEntity<byte[]> entity = new HttpEntity<>(bytes, headers);
            RestTemplate restTemplate = new RestTemplate();
            ResponseEntity<String> res = restTemplate.exchange(uploadEndpoint, HttpMethod.POST, entity, String.class);
            if (res.getStatusCode().is2xxSuccessful()) {
                return base + "/storage/v1/object/public/" + supabaseBucket + "/" + objectPath;
            }
        } catch (Exception e) {
            log.warn("Supabase Storage upload unavailable, falling back to validated image payload: {}", e.getMessage());
        }
        return null;
    }

    @Transactional
    public PartnerApplicationResponse submitApplication(PartnerApplicationSubmitRequest request, String clientIp) {
        checkRateLimit(clientIp, false);

        if (request.getWebsiteConfirm() != null && !request.getWebsiteConfirm().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid form submission.");
        }

        String clubName = request.getClubName().trim();
        String city = request.getCity().trim();
        String country = request.getCountry().trim();
        String officialEmail = request.getOfficialEmail().trim().toLowerCase(Locale.ROOT);
        String orgType = normalizeFromAllowed(request.getOrganizationType(), ALLOWED_ORG_TYPES, "Other");
        String designation = normalizeFromAllowed(request.getDesignation(), ALLOWED_DESIGNATIONS, "Other");
        String preferredPlan = normalizeFromAllowed(request.getPreferredPlan(), ALLOWED_PLANS, "Free Trial");

        // Validate logo URL if provided
        String sanitizedLogoUrl = sanitizeLogoUrl(request.getLogoUrl());

        // Duplicate application & existing club/coach checks
        if (applicationRepository.existsByOfficialEmailIgnoreCaseAndStatusIn(officialEmail, ACTIVE_OPEN_STATUSES)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An application with this official email address is already under review or approved."
            );
        }
        if (applicationRepository.existsByClubNameIgnoreCaseAndCityIgnoreCaseAndStatusIn(clubName, city, ACTIVE_OPEN_STATUSES)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An active partnership application for this club in " + city + " already exists."
            );
        }
        if (coachRepository.findByEmailIgnoreCase(officialEmail).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "An account with this email address already exists on the CPI platform."
            );
        }
        if (clubRepository.findByNameIgnoreCase(clubName).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A club with this name is already registered on the CPI platform."
            );
        }

        List<String> cleanRequirements = new ArrayList<>();
        if (request.getCpiRequirements() != null) {
            for (String item : request.getCpiRequirements()) {
                if (item != null && !item.trim().isEmpty()) {
                    cleanRequirements.add(item.trim());
                }
            }
        }
        String requirementsJson;
        try {
            requirementsJson = objectMapper.writeValueAsString(cleanRequirements);
        } catch (Exception e) {
            requirementsJson = "[]";
        }

        String appCode = generateUniqueApplicationCode();

        PartnerApplication entity = PartnerApplication.builder()
                .applicationCode(appCode)
                .clubName(clubName)
                .organizationType(orgType)
                .logoUrl(sanitizedLogoUrl)
                .website(trimOrNull(request.getWebsite()))
                .country(country)
                .state(trimOrNull(request.getState()))
                .city(city)
                .fullAddress(trimOrNull(request.getFullAddress()))
                .contactPersonName(request.getContactPersonName().trim())
                .designation(designation)
                .officialEmail(officialEmail)
                .phoneNumber(request.getPhoneNumber().trim())
                .alternativeContact(trimOrNull(request.getAlternativeContact()))
                .numberOfCoaches(request.getNumberOfCoaches())
                .numberOfPlayers(request.getNumberOfPlayers())
                .numberOfTeams(request.getNumberOfTeams())
                .ageGroups(trimOrNull(request.getAgeGroups()))
                .cricketCategory(trimOrNull(request.getCricketCategory()))
                .cpiRequirementsJson(requirementsJson)
                .preferredPlan(preferredPlan)
                .additionalRequirements(trimOrNull(request.getAdditionalRequirements()))
                .status(PartnerApplicationStatus.PENDING_APPROVAL)
                .build();

        PartnerApplication saved = applicationRepository.save(entity);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getApplicationsForAdmin(String statusFilter) {
        List<PartnerApplication> all = applicationRepository.findAllByOrderBySubmittedAtDesc();

        long pendingCount = 0;
        long underReviewCount = 0;
        long quotationSentCount = 0;
        long paymentPendingCount = 0;
        long approvedCount = 0;
        long rejectedCount = 0;
        long activatedCount = 0;

        List<PartnerApplicationResponse> filtered = new ArrayList<>();
        String filterNorm = (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter))
                ? statusFilter.trim().toUpperCase(Locale.ROOT)
                : null;

        for (PartnerApplication app : all) {
            PartnerApplicationStatus st = app.getStatus() != null ? app.getStatus() : PartnerApplicationStatus.PENDING_APPROVAL;
            switch (st) {
                case PENDING_APPROVAL -> pendingCount++;
                case UNDER_REVIEW -> underReviewCount++;
                case QUOTATION_SENT -> quotationSentCount++;
                case PAYMENT_PENDING -> paymentPendingCount++;
                case APPROVED -> approvedCount++;
                case REJECTED -> rejectedCount++;
                case ACTIVATED -> activatedCount++;
            }
            if (filterNorm == null || st.name().equals(filterNorm)) {
                filtered.add(toResponse(app));
            }
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalApplications", (long) all.size());
        summary.put("pendingCount", pendingCount);
        summary.put("underReviewCount", underReviewCount);
        summary.put("quotationSentCount", quotationSentCount);
        summary.put("paymentPendingCount", paymentPendingCount);
        summary.put("approvedCount", approvedCount);
        summary.put("rejectedCount", rejectedCount);
        summary.put("activatedCount", activatedCount);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("applications", filtered);
        result.put("summary", summary);
        return result;
    }

    @Transactional(readOnly = true)
    public PartnerApplicationResponse getApplicationById(Long id) {
        PartnerApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partnership application not found"));
        return toResponse(app);
    }

    @Transactional
    public PartnerApplicationResponse approveApplication(Long id, PartnerApplicationApproveRequest request, Long adminCoachId) {
        PartnerApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partnership application not found"));

        if (request.getApprovedExpiryDate().isBefore(request.getApprovedStartDate())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Subscription Expiry Date must be on or after the Subscription Start Date."
            );
        }

        PartnerApplicationStatus targetStage = PartnerApplicationStatus.APPROVED;
        if (request.getNextStage() != null && !request.getNextStage().isBlank()) {
            try {
                PartnerApplicationStatus parsed = PartnerApplicationStatus.valueOf(request.getNextStage().trim().toUpperCase(Locale.ROOT));
                if (parsed == PartnerApplicationStatus.ACTIVATED) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Access cannot be auto-activated before commercial approval and payment confirmation."
                    );
                }
                if (parsed == PartnerApplicationStatus.REJECTED) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use the reject endpoint to reject an application.");
                }
                targetStage = parsed;
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid next activation stage.");
            }
        }

        app.setApprovedPlan(request.getApprovedPlan().trim());
        app.setApprovedMaxCoaches(request.getApprovedMaxCoaches());
        app.setApprovedMaxPlayers(request.getApprovedMaxPlayers());
        app.setApprovedStartDate(request.getApprovedStartDate());
        app.setApprovedExpiryDate(request.getApprovedExpiryDate());
        app.setCommercialTerms(trimOrNull(request.getCommercialTerms()));
        app.setRejectionReason(null);
        app.setStatus(targetStage);
        app.setReviewedByCoachId(adminCoachId);
        app.setReviewedAt(LocalDateTime.now());

        // Note: Intentionally does NOT create a Club or Coach account yet.
        PartnerApplication saved = applicationRepository.save(app);
        return toResponse(saved);
    }

    @Transactional
    public PartnerApplicationResponse rejectApplication(Long id, PartnerApplicationRejectRequest request, Long adminCoachId) {
        PartnerApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partnership application not found"));

        app.setStatus(PartnerApplicationStatus.REJECTED);
        app.setRejectionReason(request != null ? trimOrNull(request.getRejectionReason()) : null);
        app.setReviewedByCoachId(adminCoachId);
        app.setReviewedAt(LocalDateTime.now());

        PartnerApplication saved = applicationRepository.save(app);
        return toResponse(saved);
    }

    @Transactional
    public PartnerApplicationResponse updateApplicationStage(Long id, String stage, Long adminCoachId) {
        PartnerApplication app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Partnership application not found"));

        PartnerApplicationStatus nextStatus;
        try {
            nextStatus = PartnerApplicationStatus.valueOf(stage.trim().toUpperCase(Locale.ROOT));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid application status.");
        }

        if (nextStatus == PartnerApplicationStatus.ACTIVATED) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Applications cannot be marked ACTIVATED before commercial approval and payment confirmation."
            );
        }

        app.setStatus(nextStatus);
        app.setReviewedByCoachId(adminCoachId);
        app.setReviewedAt(LocalDateTime.now());
        PartnerApplication saved = applicationRepository.save(app);
        return toResponse(saved);
    }

    private String sanitizeLogoUrl(String logoUrl) {
        if (logoUrl == null || logoUrl.trim().isEmpty()) {
            return null;
        }
        String trimmed = logoUrl.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("data:image/png;base64,")
                || lower.startsWith("data:image/jpeg;base64,")
                || lower.startsWith("data:image/jpg;base64,")
                || lower.startsWith("data:image/webp;base64,")) {
            if (trimmed.length() > 3_000_000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Logo image payload is too large.");
            }
            return trimmed;
        }
        if (lower.startsWith("https://") || lower.startsWith("http://")) {
            if (trimmed.length() > 1000) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Logo URL is too long.");
            }
            return trimmed;
        }
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid club logo format. Please upload a PNG, JPG, or WebP image."
        );
    }

    private String normalizeFromAllowed(String value, Set<String> allowed, String fallback) {
        if (value == null || value.trim().isEmpty()) {
            return fallback;
        }
        String trimmed = value.trim();
        for (String opt : allowed) {
            if (opt.equalsIgnoreCase(trimmed)) {
                return opt;
            }
        }
        return trimmed;
    }

    private String trimOrNull(String val) {
        if (val == null) return null;
        String t = val.trim();
        return t.isEmpty() ? null : t;
    }

    private String generateUniqueApplicationCode() {
        String year = String.valueOf(Year.now().getValue());
        String code;
        do {
            code = "CPI-APP-" + year + "-" + generateRandomSuffix(6);
        } while (applicationRepository.existsByApplicationCode(code));
        return code;
    }

    private String generateRandomSuffix(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
        }
        return sb.toString();
    }

    public PartnerApplicationResponse toResponse(PartnerApplication app) {
        List<String> reqs = Collections.emptyList();
        if (app.getCpiRequirementsJson() != null && !app.getCpiRequirementsJson().isBlank()) {
            try {
                reqs = objectMapper.readValue(app.getCpiRequirementsJson(), new TypeReference<List<String>>() {});
            } catch (Exception ignored) {}
        }

        return PartnerApplicationResponse.builder()
                .id(app.getId())
                .applicationCode(app.getApplicationCode())
                .clubName(app.getClubName())
                .organizationType(app.getOrganizationType())
                .logoUrl(app.getLogoUrl())
                .website(app.getWebsite())
                .country(app.getCountry())
                .state(app.getState())
                .city(app.getCity())
                .fullAddress(app.getFullAddress())
                .contactPersonName(app.getContactPersonName())
                .designation(app.getDesignation())
                .officialEmail(app.getOfficialEmail())
                .phoneNumber(app.getPhoneNumber())
                .alternativeContact(app.getAlternativeContact())
                .numberOfCoaches(app.getNumberOfCoaches())
                .numberOfPlayers(app.getNumberOfPlayers())
                .numberOfTeams(app.getNumberOfTeams())
                .ageGroups(app.getAgeGroups())
                .cricketCategory(app.getCricketCategory())
                .cpiRequirements(reqs)
                .preferredPlan(app.getPreferredPlan())
                .additionalRequirements(app.getAdditionalRequirements())
                .status(app.getStatus() != null ? app.getStatus().name() : PartnerApplicationStatus.PENDING_APPROVAL.name())
                .reviewedByCoachId(app.getReviewedByCoachId())
                .reviewedAt(app.getReviewedAt())
                .rejectionReason(app.getRejectionReason())
                .approvedPlan(app.getApprovedPlan())
                .approvedMaxCoaches(app.getApprovedMaxCoaches())
                .approvedMaxPlayers(app.getApprovedMaxPlayers())
                .approvedStartDate(app.getApprovedStartDate())
                .approvedExpiryDate(app.getApprovedExpiryDate())
                .commercialTerms(app.getCommercialTerms())
                .submittedAt(app.getSubmittedAt())
                .updatedAt(app.getUpdatedAt())
                .build();
    }
}
