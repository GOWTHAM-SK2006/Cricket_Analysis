package com.cpi.cpi_backend.dto;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PartnerApplicationSubmitRequest {

    // Section A - Organisation Information
    @NotBlank(message = "Club / Academy Name is required")
    @Size(max = 180, message = "Club / Academy Name is too long")
    private String clubName;

    @NotBlank(message = "Organisation Type is required")
    private String organizationType;

    private String logoUrl;

    @Size(max = 255, message = "Website URL is too long")
    private String website;

    @NotBlank(message = "Country is required")
    @Size(max = 100, message = "Country is too long")
    private String country;

    @Size(max = 100, message = "State is too long")
    private String state;

    @NotBlank(message = "City is required")
    @Size(max = 100, message = "City is too long")
    private String city;

    @Size(max = 1000, message = "Full address is too long")
    private String fullAddress;

    // Section B - Contact Information
    @NotBlank(message = "Contact Person Name is required")
    @Size(max = 150, message = "Contact Person Name is too long")
    private String contactPersonName;

    @NotBlank(message = "Designation is required")
    private String designation;

    @NotBlank(message = "Official Email Address is required")
    @Email(message = "Please enter a valid Official Email Address")
    @Size(max = 180, message = "Email is too long")
    private String officialEmail;

    @NotBlank(message = "Phone Number / WhatsApp Number is required")
    @Size(min = 6, max = 50, message = "Please enter a valid Phone / WhatsApp Number")
    private String phoneNumber;

    @Size(max = 100, message = "Alternative Contact is too long")
    private String alternativeContact;

    // Section C - Cricket Organisation Details
    @NotNull(message = "Number of Coaches is required")
    @Min(value = 1, message = "Number of Coaches must be at least 1")
    @Max(value = 10000, message = "Number of Coaches is invalid")
    private Integer numberOfCoaches;

    @NotNull(message = "Number of Players is required")
    @Min(value = 1, message = "Number of Players must be at least 1")
    @Max(value = 100000, message = "Number of Players is invalid")
    private Integer numberOfPlayers;

    @Min(value = 0, message = "Number of Teams cannot be negative")
    @Max(value = 5000, message = "Number of Teams is invalid")
    private Integer numberOfTeams;

    private String ageGroups;

    private String cricketCategory;

    // Section D - CPI Requirements
    private List<String> cpiRequirements;

    @NotBlank(message = "Preferred Plan is required")
    private String preferredPlan;

    @Size(max = 3000, message = "Additional requirements text is too long")
    private String additionalRequirements;

    // Bot honeypot field (should always remain blank for real users)
    private String websiteConfirm;
}
