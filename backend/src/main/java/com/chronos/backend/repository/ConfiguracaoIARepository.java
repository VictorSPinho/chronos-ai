package com.chronos.backend.repository;

import com.chronos.backend.model.ConfiguracaoIA;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ConfiguracaoIARepository extends JpaRepository<ConfiguracaoIA, Long> {
    Optional<ConfiguracaoIA> findByUsuarioId(Long usuarioId);
}