package com.cpi.cpi_backend.repository;

import com.cpi.cpi_backend.entity.Club;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClubRepository extends JpaRepository<Club, Long> {
    List<Club> findAllByOrderByCreatedAtDesc();
    Optional<Club> findByNameIgnoreCase(String name);
}
