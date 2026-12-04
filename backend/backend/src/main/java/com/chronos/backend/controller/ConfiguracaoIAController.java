package com.chronos.backend.controller;

import com.chronos.backend.model.ConfiguracaoIA;
import com.chronos.backend.repository.ConfiguracaoIARepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/config-ia")
@CrossOrigin(origins = "*")
public class ConfiguracaoIAController {

    private final ConfiguracaoIARepository configRepository;

    public ConfiguracaoIAController(ConfiguracaoIARepository configRepository) {
        this.configRepository = configRepository;
    }

    @GetMapping
    public ResponseEntity<ConfiguracaoIA> obterConfiguracao(@RequestParam Long usuarioId) {
        return configRepository.findByUsuarioId(usuarioId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping
    public ResponseEntity<ConfiguracaoIA> salvarConfiguracao(@RequestBody ConfiguracaoIA novaConfig) {
        ConfiguracaoIA config = configRepository.findByUsuarioId(novaConfig.getUsuarioId())
                .orElse(new ConfiguracaoIA());

        config.setUsuarioId(novaConfig.getUsuarioId());
        config.setProvedor(novaConfig.getProvedor());
        config.setApiKey(novaConfig.getApiKey());
        config.setLimiteHorasDia(novaConfig.getLimiteHorasDia() != null ? novaConfig.getLimiteHorasDia() : 3);

        return ResponseEntity.ok(configRepository.save(config));
    }
}