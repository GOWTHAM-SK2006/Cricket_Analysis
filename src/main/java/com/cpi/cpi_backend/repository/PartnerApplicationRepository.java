package com.cpi.cpi_backend.repository;

import com.cpi.cpi_backend.entity.PartnerApplication;
import com.cpi.cpi_backend.entity.PartnerApplicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface PartnerApplicationRepository extends JpaRepository<PartnerApplication, Long> {
    List<PartnerApplication> findAllByOrderBySubmittedAtDesc();
    List<PartnerApplication> findByStatusOrderBySubmittedAtDesc(PartnerApplicationStatus status);
    Optional<PartnerApplication> findByApplicationCode(String applicationCode);
    boolean existsByApplicationCode(String applicationCode);
    boolean existsByOfficialEmailIgnoreCaseAndStatusIn(String officialEmail, Collection<PartnerApplicationStatus> statuses);
    boolean existsByClubNameIgnoreCaseAndCityIgnoreCaseAndStatusIn(String clubName, String city, Collection<PartnerApplicationStatus> statuses);
}
