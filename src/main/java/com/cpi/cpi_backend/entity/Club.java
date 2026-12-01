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
@Table(name = "clubs", indexes = {
    @Index(name = "idx_club_status", columnList = "status"),
    @Index(name = "idx_club_admin_email", columnList = "club_admin_email")
})
public class Club {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "logo_url", columnDefinition = "TEXT")
    private String logoUrl;

    @Column(name = "contact_person")
    private String contactPerson;

    @Column(name = "email")
    private String email;

    @Column(name = "phone_number")
    private String phoneNumber;

    @Column(name = "location")
    private String location;

    @Column(name = "country")
    private String country;

    @Column(name = "subscription_plan", nullable = false)
    @Builder.Default
    private String subscriptionPlan = "Free Trial";

    @Column(name = "subscription_start_date")
    private LocalDate subscriptionStartDate;

    @Column(name = "subscription_expiry_date")
    private LocalDate subscriptionExpiryDate;

    @Column(name = "club_admin_name")
    private String clubAdminName;

    @Column(name = "club_admin_email")
    private String clubAdminEmail;

    @Column(name = "admin_coach_id")
    private Long adminCoachId;

    @Column(name = "max_coaches", nullable = false)
    @Builder.Default
    private Integer maxCoaches = 2;

    @Column(nullable = false)
    @Builder.Default
    private String status = "TRIAL"; // ACTIVE, TRIAL, SUSPENDED, EXPIRED

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
