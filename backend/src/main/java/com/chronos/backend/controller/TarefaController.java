package com.chronos.backend.controller;

import com.chronos.backend.model.Tarefa;
import com.chronos.backend.repository.TarefaRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.chronos.backend.repository.BlocoAgendaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@RestController
@RequestMapping("/api/tarefas")
@CrossOrigin(origins = "*")
public class TarefaController {

    private final TarefaRepository tarefaRepository;
    private final BlocoAgendaRepository blocoAgendaRepository;

    public TarefaController(TarefaRepository tarefaRepository, BlocoAgendaRepository blocoAgendaRepository) {
        this.tarefaRepository = tarefaRepository;
        this.blocoAgendaRepository = blocoAgendaRepository;
    }

    @GetMapping
    public List<Tarefa> listarTodas(@RequestParam Long usuarioId) {
        return tarefaRepository.findByUsuarioId(usuarioId);
    }

    @PostMapping
    public ResponseEntity<Tarefa> criar(@Valid @RequestBody Tarefa tarefa) {
        if (tarefa.getStatus() == null || tarefa.getStatus().isBlank()) {
            tarefa.setStatus("PENDENTE");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(tarefaRepository.save(tarefa));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Tarefa> atualizar(@PathVariable Long id, @Valid @RequestBody Tarefa dados) {
        return tarefaRepository.findById(id)
                .map(tarefa -> {
                    tarefa.setTitulo(dados.getTitulo());
                    tarefa.setDisciplina(dados.getDisciplina());
                    tarefa.setDescricao(dados.getDescricao());
                    tarefa.setPrazoEntrega(dados.getPrazoEntrega());
                    tarefa.setHorasEstimadas(dados.getHorasEstimadas());
                    tarefa.setDificuldade(dados.getDificuldade());
                    tarefa.setPrioridade(dados.getPrioridade());
                    if (dados.getStatus() != null) {
                        tarefa.setStatus(dados.getStatus());
                    }
                    return ResponseEntity.ok(tarefaRepository.save(tarefa));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Tarefa> alternarStatus(@PathVariable Long id) {
        return tarefaRepository.findById(id)
                .map(tarefa -> {
                    String novoStatus = "CONCLUIDA".equals(tarefa.getStatus()) ? "PENDENTE" : "CONCLUIDA";
                    tarefa.setStatus(novoStatus);
                    return ResponseEntity.ok(tarefaRepository.save(tarefa));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void deletar(@PathVariable Long id) {
        blocoAgendaRepository.deleteByTarefaId(id);
        blocoAgendaRepository.flush();
        tarefaRepository.deleteById(id);
    }

    @PatchMapping("/{id}/subtarefas")
    public ResponseEntity<Tarefa> atualizarSubtarefas(@PathVariable Long id, @RequestBody String subtarefasJson) {
        return tarefaRepository.findById(id)
                .map(tarefa -> {
                    tarefa.setSubtarefasJson(subtarefasJson);
                    return ResponseEntity.ok(tarefaRepository.save(tarefa));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}