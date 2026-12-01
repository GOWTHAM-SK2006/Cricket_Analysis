package com.cpi.cpi_backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PartnerApplicationApproveRequest {

    @NotBlank(message = "Final Subscription Plan is required")
    private String approvedPlan;

    @NotNull(message = "Permitted number of coaches is required")
    @Min(value = 1, message = "Permitted coaches must be at least 1")
    private Integer approvedMaxCoaches;

    @NotNull(message = "Permitted number of players is required")
    @Min(value = 1, message = "Permitted players must be at least 1")
    private Integer approvedMaxPlayers;

    @NotNull(message = "Subscription Start Date is required")
    private LocalDate approvedStartDate;

    @NotNull(message = "Subscription Expiry Date is required")
    private LocalDate approvedExpiryDate;

    private String commercialTerms;

    // Allows moving to APPROVED, QUOTATION_SENT, or PAYMENT_PENDING (never auto-ACTIVATED)
    private String nextStage;
}
