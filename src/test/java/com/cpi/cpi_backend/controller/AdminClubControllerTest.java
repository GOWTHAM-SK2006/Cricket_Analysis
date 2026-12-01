package com.cpi.cpi_backend.controller;

import com.cpi.cpi_backend.entity.Coach;
import com.cpi.cpi_backend.entity.Role;
import com.cpi.cpi_backend.repository.ClubRepository;
import com.cpi.cpi_backend.repository.CoachRepository;
import com.cpi.cpi_backend.security.JwtService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:clubs_testdb;DB_CLOSE_DELAY=-1;MODE=PostgreSQL",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.cache.type=simple"
})
@AutoConfigureMockMvc
class AdminClubControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private CoachRepository coachRepository;

    @Autowired
    private ClubRepository clubRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private String adminToken;
    private String coachToken;

    @BeforeEach
    void setUp() {
        clubRepository.deleteAll();

        Coach admin = coachRepository.findByEmailIgnoreCase("cpi@admin.com")
                .orElseThrow(() -> new IllegalStateException("Admin user should be seeded"));
        adminToken = jwtService.generateToken(admin);

        Coach normalCoach = coachRepository.findByEmailIgnoreCase("regular.coach@test.com")
                .orElseGet(() -> coachRepository.save(Coach.builder()
                        .name("Regular Coach")
                        .email("regular.coach@test.com")
                        .password(passwordEncoder.encode("secret123"))
                        .role(Role.USER)
                        .build()));
        coachToken = jwtService.generateToken(normalCoach);
    }

    @Test
    void nonAdminCannotAccessClubsEndpoints() throws Exception {
        mockMvc.perform(get("/api/admin/clubs"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/clubs")
                        .header("Authorization", "Bearer " + coachToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void fullClubLifecycleWorksWithDatabasePersistence() throws Exception {
        String start = LocalDate.now().toString();
        String expiry = LocalDate.now().plusDays(14).toString();

        Map<String, Object> createPayload = Map.ofEntries(
                Map.entry("name", "ABC Cricket Academy"),
                Map.entry("logoUrl", "https://example.com/abc-logo.png"),
                Map.entry("contactPerson", "Rahul Sharma"),
                Map.entry("email", "contact@abccricket.com"),
                Map.entry("phoneNumber", "+91 9876543210"),
                Map.entry("location", "Chennai"),
                Map.entry("country", "India"),
                Map.entry("subscriptionPlan", "Free Trial"),
                Map.entry("subscriptionStartDate", start),
                Map.entry("subscriptionExpiryDate", expiry),
                Map.entry("clubAdminName", "Vikram Patel"),
                Map.entry("clubAdminEmail", "vikram@abccricket.com"),
                Map.entry("temporaryPassword", "TempPass123!")
        );

        MvcResult createResult = mockMvc.perform(post("/api/admin/clubs")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("ABC Cricket Academy"))
                .andExpect(jsonPath("$.subscriptionPlan").value("Free Trial"))
                .andExpect(jsonPath("$.coachCount").value(1))
                .andExpect(jsonPath("$.maxCoaches").value(2))
                .andExpect(jsonPath("$.status").value("TRIAL"))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        long clubId = createdJson.get("id").asLong();

        // Verify Club Admin Coach account was created and linked
        Coach createdAdmin = coachRepository.findByEmailIgnoreCase("vikram@abccricket.com").orElse(null);
        assertNotNull(createdAdmin);
        assertEquals(clubId, createdAdmin.getClubId());
        assertEquals("ABC Cricket Academy", createdAdmin.getOrganizationName());

        // List clubs and verify summary counts
        mockMvc.perform(get("/api/admin/clubs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.totalClubs").value(1))
                .andExpect(jsonPath("$.summary.trialClubs").value(1))
                .andExpect(jsonPath("$.summary.activeClubs").value(0))
                .andExpect(jsonPath("$.clubs[0].name").value("ABC Cricket Academy"));

        // Edit club to Premium
        Map<String, Object> updatePayload = Map.of(
                "name", "ABC Elite Cricket Academy",
                "location", "Bengaluru",
                "country", "India",
                "subscriptionPlan", "Premium",
                "subscriptionStartDate", start,
                "subscriptionExpiryDate", LocalDate.now().plusYears(1).toString(),
                "clubAdminName", "Vikram Patel Updated",
                "clubAdminEmail", "vikram@abccricket.com"
        );

        mockMvc.perform(put("/api/admin/clubs/" + clubId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatePayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("ABC Elite Cricket Academy"))
                .andExpect(jsonPath("$.subscriptionPlan").value("Premium"))
                .andExpect(jsonPath("$.maxCoaches").value(10))
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // Suspend and Re-activate
        mockMvc.perform(patch("/api/admin/clubs/" + clubId + "/status")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"));

        mockMvc.perform(patch("/api/admin/clubs/" + clubId + "/status")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // Delete club
        mockMvc.perform(delete("/api/admin/clubs/" + clubId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNoContent());

        assertTrue(clubRepository.findById(clubId).isEmpty());
        assertTrue(coachRepository.findByEmailIgnoreCase("vikram@abccricket.com").isEmpty());
    }
}
