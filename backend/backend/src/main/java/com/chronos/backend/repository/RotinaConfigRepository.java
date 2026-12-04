package com.chronos.backend.repository;

import com.chronos.backend.model.RotinaConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface RotinaConfigRepository extends JpaRepository<RotinaConfig, Long> {

    Optional<RotinaConfig> findByUsuarioId(Long usuarioId);
}
