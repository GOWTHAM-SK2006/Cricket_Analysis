package com.cpi.cpi_backend.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "partner_applications", indexes = {
    @Index(name = "idx_partner_app_code", columnList = "application_code", unique = true),
    @Index(name = "idx_partner_app_email", columnList = "official_email"),
    @Index(name = "idx_partner_app_status", columnList = "status"),
    @Index(name = "idx_partner_app_submitted", columnList = "submitted_at")
})
public class PartnerApplication {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "application_code", nullable = false, unique = true, length = 40)
    private String applicationCode;

    // Section A - Organisation Information
    @Column(name = "club_name", nullable = false)
    private String clubName;

    @Column(name = "organization_type", nullable = false, length = 80)
    private String organizationType;

    @Column(name = "logo_url", columnDefinition = "TEXT")
    private String logoUrl;

    @Column(name = "website", length = 255)
    private String website;

    @Column(name = "country", nullable = false, length = 100)
    private String country;

    @Column(name = "state", length = 100)
    private String state;

    @Column(name = "city", nullable = false, length = 100)
    private String city;

    @Column(name = "full_address", columnDefinition = "TEXT")
    private String fullAddress;

    // Section B - Contact Information
    @Column(name = "contact_person_name", nullable = false)
    private String contactPersonName;

    @Column(name = "designation", nullable = false, length = 80)
    private String designation;

    @Column(name = "official_email", nullable = false)
    private String officialEmail;

    @Column(name = "phone_number", nullable = false, length = 50)
    private String phoneNumber;

    @Column(name = "alternative_contact", length = 100)
    private String alternativeContact;

    // Section C - Cricket Organisation Details
    @Column(name = "number_of_coaches", nullable = false)
    private Integer numberOfCoaches;

    @Column(name = "number_of_players", nullable = false)
    private Integer numberOfPlayers;

    @Column(name = "number_of_teams")
    private Integer numberOfTeams;

    @Column(name = "age_groups", length = 40)
    private String ageGroups;

    @Column(name = "cricket_category", length = 40)
    private String cricketCategory;

    // Section D - CPI Requirements
    @Column(name = "cpi_requirements_json", columnDefinition = "TEXT")
    private String cpiRequirementsJson;

    @Column(name = "preferred_plan", nullable = false, length = 60)
    private String preferredPlan;

    @Column(name = "additional_requirements", columnDefinition = "TEXT")
    private String additionalRequirements;

    // Workflow & Review Metadata
    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private PartnerApplicationStatus status = PartnerApplicationStatus.PENDING_APPROVAL;

    @Column(name = "reviewed_by_coach_id")
    private Long reviewedByCoachId;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    // Approval Configuration (stored prior to commercial activation)
    @Column(name = "approved_plan", length = 60)
    private String approvedPlan;

    @Column(name = "approved_max_coaches")
    private Integer approvedMaxCoaches;

    @Column(name = "approved_max_players")
    private Integer approvedMaxPlayers;

    @Column(name = "approved_start_date")
    private LocalDate approvedStartDate;

    @Column(name = "approved_expiry_date")
    private LocalDate approvedExpiryDate;

    @Column(name = "commercial_terms", columnDefinition = "TEXT")
    private String commercialTerms;

    @CreationTimestamp
    @Column(name = "submitted_at", nullable = false, updatable = false)
    private LocalDateTime submittedAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
