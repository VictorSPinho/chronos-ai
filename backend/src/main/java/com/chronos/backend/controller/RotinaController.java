package com.chronos.backend.controller;

import com.chronos.backend.model.RotinaConfig;
import com.chronos.backend.repository.RotinaConfigRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rotina")
@CrossOrigin(origins = "*")
public class RotinaController {

    private final RotinaConfigRepository rotinaRepository;

    public RotinaController(RotinaConfigRepository rotinaRepository) {
        this.rotinaRepository = rotinaRepository;
    }

    @GetMapping
    public ResponseEntity<RotinaConfig> obterRotina(@RequestParam Long usuarioId) {
        return rotinaRepository.findByUsuarioId(usuarioId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping
    public ResponseEntity<RotinaConfig> salvarRotina(@RequestBody RotinaConfig dados) {
        RotinaConfig config = rotinaRepository.findByUsuarioId(dados.getUsuarioId())
                .orElse(new RotinaConfig());

        config.setUsuarioId(dados.getUsuarioId());
        config.setGradeJson(dados.getGradeJson());
        config.setLimiteEstudoContinuo(dados.getLimiteEstudoContinuo() != null ? dados.getLimiteEstudoContinuo() : 3);
        config.setAntecedenciaEntrega(dados.getAntecedenciaEntrega() != null ? dados.getAntecedenciaEntrega() : 2);
        config.setDiasInativosJson(dados.getDiasInativosJson() != null ? dados.getDiasInativosJson() : "[]");

        return ResponseEntity.ok(rotinaRepository.save(config));
    }
}
