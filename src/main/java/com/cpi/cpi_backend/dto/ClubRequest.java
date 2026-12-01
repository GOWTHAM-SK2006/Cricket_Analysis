package com.cpi.cpi_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClubRequest {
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
    private String temporaryPassword;
    private Integer maxCoaches;
}
