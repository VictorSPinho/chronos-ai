package com.chronos.backend.repository;

import com.chronos.backend.model.Disciplina;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DisciplinaRepository extends JpaRepository<Disciplina, Long> {
    List<Disciplina> findByUsuarioId(Long usuarioId);
}