package com.chronos.backend.controller;

import com.chronos.backend.model.BlocoAgenda;
import com.chronos.backend.repository.BlocoAgendaRepository;
import com.chronos.backend.service.CronogramaIAService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/agenda")
@CrossOrigin(origins = "*")
public class AgendaController {

    private final BlocoAgendaRepository blocoAgendaRepository;
    private final CronogramaIAService cronogramaIAService;

    public AgendaController(BlocoAgendaRepository blocoAgendaRepository,
                            CronogramaIAService cronogramaIAService) {
        this.blocoAgendaRepository = blocoAgendaRepository;
        this.cronogramaIAService = cronogramaIAService;
    }

    @GetMapping
    public List<BlocoAgenda> listarAgenda(@RequestParam Long usuarioId) {
        return blocoAgendaRepository.findByUsuarioId(usuarioId);
    }

    @PostMapping("/gerar")
    public ResponseEntity<List<BlocoAgenda>> gerarCronograma(@RequestParam Long usuarioId) {
        List<BlocoAgenda> agenda = cronogramaIAService.gerarCronograma(usuarioId);
        return ResponseEntity.ok(agenda);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletarBloco(@PathVariable Long id) {
        if (!blocoAgendaRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        blocoAgendaRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}