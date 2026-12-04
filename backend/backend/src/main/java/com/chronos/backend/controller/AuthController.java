package com.chronos.backend.controller;

import com.chronos.backend.model.Usuario;
import com.chronos.backend.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final UsuarioRepository usuarioRepository;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public AuthController(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    public record CadastroRequest(
            String nomeCompleto,
            String email,
            String curso,
            String instituicaoEnsino,
            String senha,
            Boolean aceitouTermos
    ) {}

    public record LoginRequest(String email, String senha) {}

    public record UsuarioResponse(
            Long id,
            String nomeCompleto,
            String email,
            String curso,
            String instituicaoEnsino
    ) {}

    @PostMapping("/cadastro")
    public ResponseEntity<?> cadastrar(@RequestBody CadastroRequest req) {
        if (req.nomeCompleto() == null || req.nomeCompleto().isBlank() ||
            req.email() == null || req.email().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Nome completo e e-mail são obrigatórios."));
        }

        if (req.senha() == null || req.senha().length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("erro", "A senha deve ter no mínimo 8 caracteres."));
        }

        if (!Boolean.TRUE.equals(req.aceitouTermos())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "É obrigatório aceitar os Termos de Uso e a Política de Privacidade (LGPD)."));
        }

        String emailNormalizado = req.email().trim().toLowerCase();
        if (usuarioRepository.existsByEmail(emailNormalizado)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("erro", "Este e-mail já está cadastrado."));
        }

        Usuario novo = new Usuario();
        novo.setNomeCompleto(req.nomeCompleto().trim());
        novo.setEmail(emailNormalizado);
        novo.setCurso(req.curso() != null ? req.curso().trim() : "");
        novo.setInstituicaoEnsino(req.instituicaoEnsino() != null ? req.instituicaoEnsino().trim() : "");
        novo.setSenhaHash(passwordEncoder.encode(req.senha()));
        novo.setAceitouTermos(true);

        Usuario salvo = usuarioRepository.save(novo);
        return ResponseEntity.status(HttpStatus.CREATED).body(new UsuarioResponse(
                salvo.getId(), salvo.getNomeCompleto(), salvo.getEmail(), salvo.getCurso(), salvo.getInstituicaoEnsino()
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {
        if (req.email() == null || req.senha() == null) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe e-mail e senha."));
        }

        Optional<Usuario> opt = usuarioRepository.findByEmail(req.email().trim().toLowerCase());
        if (opt.isEmpty() || !passwordEncoder.matches(req.senha(), opt.get().getSenhaHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("erro", "E-mail ou senha inválidos."));
        }

        Usuario u = opt.get();
        return ResponseEntity.ok(new UsuarioResponse(
                u.getId(), u.getNomeCompleto(), u.getEmail(), u.getCurso(), u.getInstituicaoEnsino()
        ));
    }
}