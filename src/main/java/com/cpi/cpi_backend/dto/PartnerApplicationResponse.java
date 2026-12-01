package com.cpi.cpi_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PartnerApplicationResponse {
    private Long id;
    private String applicationCode;

    private String clubName;
    private String organizationType;
    private String logoUrl;
    private String website;
    private String country;
    private String state;
    private String city;
    private String fullAddress;

    private String contactPersonName;
    private String designation;
    private String officialEmail;
    private String phoneNumber;
    private String alternativeContact;

    private Integer numberOfCoaches;
    private Integer numberOfPlayers;
    private Integer numberOfTeams;
    private String ageGroups;
    private String cricketCategory;

    private List<String> cpiRequirements;
    private String preferredPlan;
    private String additionalRequirements;

    private String status;
    private Long reviewedByCoachId;
    private LocalDateTime reviewedAt;
    private String rejectionReason;

    private String approvedPlan;
    private Integer approvedMaxCoaches;
    private Integer approvedMaxPlayers;
    private LocalDate approvedStartDate;
    private LocalDate approvedExpiryDate;
    private String commercialTerms;

    private LocalDateTime submittedAt;
    private LocalDateTime updatedAt;
}
