package com.chronos.backend.controller;

import com.chronos.backend.model.Disciplina;
import com.chronos.backend.repository.DisciplinaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/disciplinas")
@CrossOrigin(origins = "*")
public class DisciplinaController {

    private final DisciplinaRepository disciplinaRepository;

    public DisciplinaController(DisciplinaRepository disciplinaRepository) {
        this.disciplinaRepository = disciplinaRepository;
    }

    @GetMapping
    public List<Disciplina> listar(@RequestParam Long usuarioId) {
        return disciplinaRepository.findByUsuarioId(usuarioId);
    }

    @PostMapping
    public ResponseEntity<Disciplina> criar(@RequestBody Disciplina disciplina) {
        if (disciplina.getFaltas() == null) disciplina.setFaltas(0);
        if (disciplina.getArquivada() == null) disciplina.setArquivada(false);
        if (disciplina.getCargaHoraria() == null) disciplina.setCargaHoraria(60);
        return ResponseEntity.status(HttpStatus.CREATED).body(disciplinaRepository.save(disciplina));
    }

    @PatchMapping("/{id}/faltas")
    public ResponseEntity<Disciplina> atualizarFaltas(@PathVariable Long id, @RequestParam int delta) {
        return disciplinaRepository.findById(id)
                .map(d -> {
                    int novasFaltas = Math.max(0, (d.getFaltas() != null ? d.getFaltas() : 0) + delta);
                    d.setFaltas(novasFaltas);
                    return ResponseEntity.ok(disciplinaRepository.save(d));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/arquivar")
    public ResponseEntity<Disciplina> alternarArquivo(@PathVariable Long id) {
        return disciplinaRepository.findById(id)
                .map(d -> {
                    d.setArquivada(!Boolean.TRUE.equals(d.getArquivada()));
                    return ResponseEntity.ok(disciplinaRepository.save(d));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable Long id) {
        if (!disciplinaRepository.existsById(id)) return ResponseEntity.notFound().build();
        disciplinaRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}