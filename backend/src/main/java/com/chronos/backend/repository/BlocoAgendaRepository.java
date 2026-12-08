package com.chronos.backend.repository;

import com.chronos.backend.model.BlocoAgenda;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BlocoAgendaRepository extends JpaRepository<BlocoAgenda, Long> {
    List<BlocoAgenda> findByUsuarioId(Long usuarioId);
    void deleteByUsuarioId(Long usuarioId);
    @Modifying
    @Query("DELETE FROM BlocoAgenda b WHERE b.tarefa.id = :tarefaId")
    void deleteByTarefaId(@Param("tarefaId") Long tarefaId);
}