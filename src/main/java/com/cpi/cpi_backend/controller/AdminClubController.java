package com.cpi.cpi_backend.controller;

import com.cpi.cpi_backend.dto.ClubRequest;
import com.cpi.cpi_backend.dto.ClubResponse;
import com.cpi.cpi_backend.entity.Club;
import com.cpi.cpi_backend.entity.Coach;
import com.cpi.cpi_backend.entity.Role;
import com.cpi.cpi_backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/admin/clubs")
@RequiredArgsConstructor
public class AdminClubController {

    private final ClubRepository clubRepository;
    private final CoachRepository coachRepository;
    private final PlayerRepository playerRepository;
    private final TeamRepository teamRepository;
    private final PracticeAssessmentRepository practiceAssessmentRepository;
    private final MatchAssessmentRepository matchAssessmentRepository;
    private final NotificationRepository notificationRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;

    private String normalizePlan(String plan) {
        if (plan != null && plan.trim().equalsIgnoreCase("Premium")) {
            return "Premium";
        }
        return "Free Trial";
    }

    private int defaultMaxCoachesForPlan(String plan) {
        return "Premium".equals(plan) ? 10 : 2;
    }

    private String resolveEffectiveStatus(Club club) {
        String current = club.getStatus() != null ? club.getStatus().toUpperCase(Locale.ROOT) : "TRIAL";
        if ("SUSPENDED".equals(current)) {
            return "SUSPENDED";
        }
        if (club.getSubscriptionExpiryDate() != null && club.getSubscriptionExpiryDate().isBefore(LocalDate.now())) {
            return "EXPIRED";
        }
        if ("TRIAL".equals(current) || "Free Trial".equalsIgnoreCase(club.getSubscriptionPlan())) {
            return "TRIAL";
        }
        return "ACTIVE";
    }

    private ClubResponse toResponse(Club club, long coachCount) {
        return ClubResponse.builder()
                .id(club.getId())
                .name(club.getName())
                .logoUrl(club.getLogoUrl())
                .contactPerson(club.getContactPerson())
                .email(club.getEmail())
                .phoneNumber(club.getPhoneNumber())
                .location(club.getLocation())
                .country(club.getCountry())
                .subscriptionPlan(club.getSubscriptionPlan())
                .subscriptionStartDate(club.getSubscriptionStartDate())
                .subscriptionExpiryDate(club.getSubscriptionExpiryDate())
                .clubAdminName(club.getClubAdminName())
                .clubAdminEmail(club.getClubAdminEmail())
                .adminCoachId(club.getAdminCoachId())
                .coachCount(coachCount)
                .maxCoaches(club.getMaxCoaches() != null ? club.getMaxCoaches() : defaultMaxCoachesForPlan(club.getSubscriptionPlan()))
                .status(resolveEffectiveStatus(club))
                .createdAt(club.getCreatedAt())
                .updatedAt(club.getUpdatedAt())
                .build();
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getAllClubs() {
        List<Club> clubs = clubRepository.findAllByOrderByCreatedAtDesc();

        Map<Long, Long> coachCountsByClub = new HashMap<>();
        for (Coach c : coachRepository.findAll()) {
            if (c.getClubId() != null) {
                coachCountsByClub.merge(c.getClubId(), 1L, Long::sum);
            }
        }

        List<ClubResponse> responses = new ArrayList<>();
        long activeCount = 0;
        long trialCount = 0;
        long expiredCount = 0;
        long suspendedCount = 0;

        for (Club club : clubs) {
            long count = coachCountsByClub.getOrDefault(club.getId(), 0L);
            ClubResponse resp = toResponse(club, count);
            responses.add(resp);

            switch (resp.getStatus()) {
                case "ACTIVE" -> activeCount++;
                case "TRIAL" -> trialCount++;
                case "EXPIRED" -> expiredCount++;
                case "SUSPENDED" -> suspendedCount++;
            }
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalClubs", (long) responses.size());
        summary.put("activeClubs", activeCount);
        summary.put("trialClubs", trialCount);
        summary.put("expiredClubs", expiredCount);
        summary.put("suspendedClubs", suspendedCount);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("clubs", responses);
        body.put("summary", summary);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<ClubResponse> getClubById(@PathVariable Long id) {
        Club club = clubRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Club not found"));
        long coachCount = coachRepository.countByClubId(club.getId());
        return ResponseEntity.ok(toResponse(club, coachCount));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<ClubResponse> createClub(@RequestBody ClubRequest request) {
        if (request.getName() == null || request.getName().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Club / Academy Name is required");
        }
        if (request.getClubAdminName() == null || request.getClubAdminName().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Club Admin Name is required");
        }
        if (request.getClubAdminEmail() == null || request.getClubAdminEmail().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Club Admin Email is required");
        }
        if (request.getTemporaryPassword() == null || request.getTemporaryPassword().trim().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Temporary Password must be at least 6 characters");
        }

        String adminEmailNormalized = request.getClubAdminEmail().trim().toLowerCase(Locale.ROOT);
        if (coachRepository.findByEmailIgnoreCase(adminEmailNormalized).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this Club Admin Email already exists");
        }

        String plan = normalizePlan(request.getSubscriptionPlan());
        LocalDate startDate = request.getSubscriptionStartDate() != null ? request.getSubscriptionStartDate() : LocalDate.now();
        LocalDate expiryDate = request.getSubscriptionExpiryDate() != null
                ? request.getSubscriptionExpiryDate()
                : ("Premium".equals(plan) ? startDate.plusYears(1) : startDate.plusDays(14));

        int maxCoaches = (request.getMaxCoaches() != null && request.getMaxCoaches() > 0)
                ? request.getMaxCoaches()
                : defaultMaxCoachesForPlan(plan);

        String initialStatus;
        if (expiryDate.isBefore(LocalDate.now())) {
            initialStatus = "EXPIRED";
        } else if ("Free Trial".equals(plan)) {
            initialStatus = "TRIAL";
        } else {
            initialStatus = "ACTIVE";
        }

        Club club = Club.builder()
                .name(request.getName().trim())
                .logoUrl(request.getLogoUrl() != null ? request.getLogoUrl().trim() : null)
                .contactPerson(request.getContactPerson() != null ? request.getContactPerson().trim() : null)
                .email(request.getEmail() != null ? request.getEmail().trim().toLowerCase(Locale.ROOT) : adminEmailNormalized)
                .phoneNumber(request.getPhoneNumber() != null ? request.getPhoneNumber().trim() : null)
                .location(request.getLocation() != null ? request.getLocation().trim() : null)
                .country(request.getCountry() != null ? request.getCountry().trim() : null)
                .subscriptionPlan(plan)
                .subscriptionStartDate(startDate)
                .subscriptionExpiryDate(expiryDate)
                .clubAdminName(request.getClubAdminName().trim())
                .clubAdminEmail(adminEmailNormalized)
                .maxCoaches(maxCoaches)
                .status(initialStatus)
                .build();

        Club savedClub = clubRepository.save(club);

        Coach adminCoach = Coach.builder()
                .name(request.getClubAdminName().trim())
                .email(adminEmailNormalized)
                .password(passwordEncoder.encode(request.getTemporaryPassword().trim()))
                .role(Role.USER)
                .organizationName(savedClub.getName())
                .clubId(savedClub.getId())
                .build();

        Coach savedCoach = coachRepository.save(adminCoach);
        savedClub.setAdminCoachId(savedCoach.getId());
        savedClub = clubRepository.save(savedClub);

        long coachCount = coachRepository.countByClubId(savedClub.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(savedClub, coachCount));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<ClubResponse> updateClub(@PathVariable Long id, @RequestBody ClubRequest request) {
        Club club = clubRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Club not found"));

        if (request.getName() == null || request.getName().trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Club / Academy Name is required");
        }

        String oldPlan = club.getSubscriptionPlan();
        String newPlan = request.getSubscriptionPlan() != null ? normalizePlan(request.getSubscriptionPlan()) : oldPlan;

        club.setName(request.getName().trim());
        if (request.getLogoUrl() != null) club.setLogoUrl(request.getLogoUrl().trim());
        if (request.getContactPerson() != null) club.setContactPerson(request.getContactPerson().trim());
        if (request.getEmail() != null) club.setEmail(request.getEmail().trim().toLowerCase(Locale.ROOT));
        if (request.getPhoneNumber() != null) club.setPhoneNumber(request.getPhoneNumber().trim());
        if (request.getLocation() != null) club.setLocation(request.getLocation().trim());
        if (request.getCountry() != null) club.setCountry(request.getCountry().trim());
        club.setSubscriptionPlan(newPlan);
        if (request.getSubscriptionStartDate() != null) club.setSubscriptionStartDate(request.getSubscriptionStartDate());
        if (request.getSubscriptionExpiryDate() != null) club.setSubscriptionExpiryDate(request.getSubscriptionExpiryDate());

        if (request.getMaxCoaches() != null && request.getMaxCoaches() > 0) {
            club.setMaxCoaches(request.getMaxCoaches());
        } else if (!Objects.equals(oldPlan, newPlan)) {
            club.setMaxCoaches(defaultMaxCoachesForPlan(newPlan));
        }

        // Update club admin coach record if present
        String nextAdminName = request.getClubAdminName() != null && !request.getClubAdminName().trim().isEmpty()
                ? request.getClubAdminName().trim()
                : club.getClubAdminName();
        String nextAdminEmail = request.getClubAdminEmail() != null && !request.getClubAdminEmail().trim().isEmpty()
                ? request.getClubAdminEmail().trim().toLowerCase(Locale.ROOT)
                : club.getClubAdminEmail();

        if (request.getTemporaryPassword() != null && !request.getTemporaryPassword().trim().isEmpty()
                && request.getTemporaryPassword().trim().length() < 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Temporary Password must be at least 6 characters");
        }

        Coach linkedCoach = club.getAdminCoachId() != null
                ? coachRepository.findById(club.getAdminCoachId()).orElse(null)
                : null;

        if (linkedCoach != null) {
            if (nextAdminEmail != null && !nextAdminEmail.equalsIgnoreCase(linkedCoach.getEmail())) {
                Optional<Coach> duplicate = coachRepository.findByEmailIgnoreCase(nextAdminEmail);
                if (duplicate.isPresent() && !duplicate.get().getId().equals(linkedCoach.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this Club Admin Email already exists");
                }
                linkedCoach.setEmail(nextAdminEmail);
            }
            if (nextAdminName != null) {
                linkedCoach.setName(nextAdminName);
            }
            linkedCoach.setOrganizationName(club.getName());
            linkedCoach.setClubId(club.getId());
            if (request.getTemporaryPassword() != null && !request.getTemporaryPassword().trim().isEmpty()) {
                linkedCoach.setPassword(passwordEncoder.encode(request.getTemporaryPassword().trim()));
            }
            coachRepository.save(linkedCoach);
        } else if (nextAdminEmail != null && request.getTemporaryPassword() != null && !request.getTemporaryPassword().trim().isEmpty()) {
            if (coachRepository.findByEmailIgnoreCase(nextAdminEmail).isPresent()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this Club Admin Email already exists");
            }
            Coach newCoach = Coach.builder()
                    .name(nextAdminName != null ? nextAdminName : club.getName() + " Admin")
                    .email(nextAdminEmail)
                    .password(passwordEncoder.encode(request.getTemporaryPassword().trim()))
                    .role(Role.USER)
                    .organizationName(club.getName())
                    .clubId(club.getId())
                    .build();
            Coach savedCoach = coachRepository.save(newCoach);
            club.setAdminCoachId(savedCoach.getId());
        }

        club.setClubAdminName(nextAdminName);
        club.setClubAdminEmail(nextAdminEmail);

        if (!"SUSPENDED".equalsIgnoreCase(club.getStatus())) {
            if (club.getSubscriptionExpiryDate() != null && club.getSubscriptionExpiryDate().isBefore(LocalDate.now())) {
                club.setStatus("EXPIRED");
            } else if ("Free Trial".equals(newPlan)) {
                club.setStatus("TRIAL");
            } else {
                club.setStatus("ACTIVE");
            }
        }

        Club updated = clubRepository.save(club);
        long coachCount = coachRepository.countByClubId(updated.getId());
        return ResponseEntity.ok(toResponse(updated, coachCount));
    }

    @PatchMapping("/{id}/status")
    @Transactional
    public ResponseEntity<ClubResponse> toggleClubStatus(@PathVariable Long id) {
        Club club = clubRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Club not found"));

        String effective = resolveEffectiveStatus(club);
        if ("ACTIVE".equals(effective) || "TRIAL".equals(effective)) {
            club.setStatus("SUSPENDED");
        } else {
            if ("EXPIRED".equals(effective) && club.getSubscriptionExpiryDate() != null
                    && club.getSubscriptionExpiryDate().isBefore(LocalDate.now())) {
                club.setSubscriptionExpiryDate(LocalDate.now().plusDays(30));
            }
            club.setStatus("Free Trial".equalsIgnoreCase(club.getSubscriptionPlan()) ? "TRIAL" : "ACTIVE");
        }

        Club saved = clubRepository.save(club);
        long coachCount = coachRepository.countByClubId(saved.getId());
        return ResponseEntity.ok(toResponse(saved, coachCount));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> deleteClub(@PathVariable Long id) {
        Club club = clubRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Club not found"));

        List<Coach> clubCoaches = coachRepository.findByClubId(club.getId());
        for (Coach coach : clubCoaches) {
            boolean hasRelatedData = !playerRepository.findByCreatorCoachId(coach.getId()).isEmpty()
                    || !teamRepository.findByCoachId(coach.getId()).isEmpty()
                    || !practiceAssessmentRepository.findByCoachId(coach.getId()).isEmpty()
                    || !matchAssessmentRepository.findByCoachId(coach.getId()).isEmpty();

            if (!hasRelatedData && Objects.equals(coach.getId(), club.getAdminCoachId())) {
                notificationRepository.deleteAllByCoachId(coach.getId());
                passwordResetTokenRepository.deleteByCoach(coach);
                coachRepository.delete(coach);
            } else {
                coach.setClubId(null);
                coachRepository.save(coach);
            }
        }

        clubRepository.delete(club);
        return ResponseEntity.noContent().build();
    }
}
