package com.cpi.cpi_backend.controller;

import com.cpi.cpi_backend.entity.Coach;
import com.cpi.cpi_backend.entity.PartnerApplicationStatus;
import com.cpi.cpi_backend.entity.Role;
import com.cpi.cpi_backend.repository.ClubRepository;
import com.cpi.cpi_backend.repository.CoachRepository;
import com.cpi.cpi_backend.repository.PartnerApplicationRepository;
import com.cpi.cpi_backend.security.JwtService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:partner_apps_testdb;DB_CLOSE_DELAY=-1;MODE=PostgreSQL",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.cache.type=simple"
})
@AutoConfigureMockMvc
class PartnerApplicationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PartnerApplicationRepository applicationRepository;

    @Autowired
    private ClubRepository clubRepository;

    @Autowired
    private CoachRepository coachRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private String adminToken;
    private String coachToken;

    @BeforeEach
    void setUp() {
        applicationRepository.deleteAll();
        clubRepository.deleteAll();

        Coach admin = coachRepository.findByEmailIgnoreCase("cpi@admin.com")
                .orElseThrow(() -> new IllegalStateException("Admin user should be seeded"));
        adminToken = jwtService.generateToken(admin);

        Coach normalCoach = coachRepository.findByEmailIgnoreCase("partner.test.coach@test.com")
                .orElseGet(() -> coachRepository.save(Coach.builder()
                        .name("Partner Test Coach")
                        .email("partner.test.coach@test.com")
                        .password(passwordEncoder.encode("secret123"))
                        .role(Role.USER)
                        .build()));
        coachToken = jwtService.generateToken(normalCoach);
    }

    @Test
    void logoUploadRejectsInvalidAndAcceptsPng() throws Exception {
        MockMultipartFile svgFile = new MockMultipartFile(
                "file",
                "logo.svg",
                "image/svg+xml",
                "<svg xmlns='http://www.w3.org/2000/svg'></svg>".getBytes()
        );
        mockMvc.perform(multipart("/api/public/partner-applications/logo").file(svgFile))
                .andExpect(status().isBadRequest());

        byte[] pngHeader = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D};
        MockMultipartFile pngFile = new MockMultipartFile(
                "file",
                "logo.png",
                "image/png",
                pngHeader
        );
        mockMvc.perform(multipart("/api/public/partner-applications/logo").file(pngFile))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mimeType").value("image/png"))
                .andExpect(jsonPath("$.logoUrl").isNotEmpty());
    }

    @Test
    void fullPartnershipApplicationAndApprovalWorkflow() throws Exception {
        Map<String, Object> submitPayload = Map.ofEntries(
                Map.entry("clubName", "XYZ Cricket Academy"),
                Map.entry("organizationType", "Cricket Academy"),
                Map.entry("country", "India"),
                Map.entry("state", "Maharashtra"),
                Map.entry("city", "Pune"),
                Map.entry("fullAddress", "12 Stadium Road, Pune"),
                Map.entry("contactPersonName", "Anil Deshmukh"),
                Map.entry("designation", "Director"),
                Map.entry("officialEmail", "director@xyzacademy.com"),
                Map.entry("phoneNumber", "+91 9820012345"),
                Map.entry("numberOfCoaches", 4),
                Map.entry("numberOfPlayers", 80),
                Map.entry("numberOfTeams", 5),
                Map.entry("ageGroups", "Both"),
                Map.entry("cricketCategory", "Both"),
                Map.entry("cpiRequirements", List.of("Player Performance Analytics", "AI Performance Reports")),
                Map.entry("preferredPlan", "Pro"),
                Map.entry("additionalRequirements", "Need branded academy reports.")
        );

        MvcResult submitRes = mockMvc.perform(post("/api/public/partner-applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(submitPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.applicationCode").isNotEmpty())
                .andExpect(jsonPath("$.status").value("PENDING_APPROVAL"))
                .andReturn();

        JsonNode submitJson = objectMapper.readTree(submitRes.getResponse().getContentAsString());
        long appId = submitJson.get("id").asLong();

        // Ensure NO club or coach account was created on submission
        assertEquals(0, clubRepository.count());
        assertTrue(coachRepository.findByEmailIgnoreCase("director@xyzacademy.com").isEmpty());

        // Duplicate application must be rejected
        mockMvc.perform(post("/api/public/partner-applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(submitPayload)))
                .andExpect(status().isConflict());

        // Non-admin cannot view admin applications
        mockMvc.perform(get("/api/admin/partner-applications"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/partner-applications")
                        .header("Authorization", "Bearer " + coachToken))
                .andExpect(status().isForbidden());

        // Super Admin lists and views application
        mockMvc.perform(get("/api/admin/partner-applications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.totalApplications").value(1))
                .andExpect(jsonPath("$.summary.pendingCount").value(1))
                .andExpect(jsonPath("$.applications[0].clubName").value("XYZ Cricket Academy"));

        // Super Admin cannot auto-activate directly from approve
        Map<String, Object> badApprove = Map.of(
                "approvedPlan", "Pro",
                "approvedMaxCoaches", 6,
                "approvedMaxPlayers", 100,
                "approvedStartDate", LocalDate.now().toString(),
                "approvedExpiryDate", LocalDate.now().plusYears(1).toString(),
                "nextStage", "ACTIVATED"
        );
        mockMvc.perform(post("/api/admin/partner-applications/" + appId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badApprove)))
                .andExpect(status().isBadRequest());

        // Super Admin approves with commercial config -> moves to APPROVED without creating active club
        Map<String, Object> approvePayload = Map.of(
                "approvedPlan", "Pro",
                "approvedMaxCoaches", 6,
                "approvedMaxPlayers", 100,
                "approvedStartDate", LocalDate.now().toString(),
                "approvedExpiryDate", LocalDate.now().plusYears(1).toString(),
                "commercialTerms", "Annual Pro agreement pending invoice payment",
                "nextStage", "APPROVED"
        );
        mockMvc.perform(post("/api/admin/partner-applications/" + appId + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(approvePayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.approvedMaxCoaches").value(6))
                .andExpect(jsonPath("$.approvedMaxPlayers").value(100));

        assertEquals(0, clubRepository.count());
        assertTrue(coachRepository.findByEmailIgnoreCase("director@xyzacademy.com").isEmpty());

        // Super Admin rejects
        mockMvc.perform(post("/api/admin/partner-applications/" + appId + "/reject")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("rejectionReason", "Commercial terms declined"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Commercial terms declined"));

        var saved = applicationRepository.findById(appId).orElseThrow();
        assertEquals(PartnerApplicationStatus.REJECTED, saved.getStatus());
    }
}
