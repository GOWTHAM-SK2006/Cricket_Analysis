package com.cpi.cpi_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClubResponse {
    private Long id;
    private String name;
    private String logoUrl;
    private String contactPerson;
    private String email;
    private String phoneNumber;
    private String location;
    private String country;
    private String subscriptionPlan;
    private LocalDate subscriptionStartDate;
    private LocalDate subscriptionExpiryDate;
    private String clubAdminName;
    private String clubAdminEmail;
    private Long adminCoachId;
    private long coachCount;
    private int maxCoaches;
    private String status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
