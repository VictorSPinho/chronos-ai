package com.chronos.backend.repository;

import com.chronos.backend.model.BlocoAgenda;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface BlocoAgendaRepository extends JpaRepository<BlocoAgenda, Long> {
    List<BlocoAgenda> findByUsuarioId(Long usuarioId);
    void deleteByUsuarioId(Long usuarioId);
}