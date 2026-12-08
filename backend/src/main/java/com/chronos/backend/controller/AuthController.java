package com.chronos.backend.controller;

import com.chronos.backend.model.Usuario;
import com.chronos.backend.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final UsuarioRepository usuarioRepository;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, CodigoRecuperacao> codigosRecuperacao = new ConcurrentHashMap<>();

    public AuthController(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    public record CadastroRequest(
            String nomeCompleto,
            String email,
            String curso,
            String instituicaoEnsino,
            String semestreAtual,
            String senha,
            Boolean aceitouTermos
    ) {}

    public record LoginRequest(String email, String senha) {}

    public record UsuarioResponse(
            Long id,
            String nomeCompleto,
            String email,
            String curso,
            String instituicaoEnsino,
            String semestreAtual
    ) {}

    public record AlterarSenhaRequest(String senhaAtual, String novaSenha) {}

    public record SolicitarRecuperacaoRequest(String email) {}

    public record RedefinirSenhaRequest(String email, String codigo, String novaSenha) {}

    private record CodigoRecuperacao(String codigo, LocalDateTime expiraEm) {}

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
        novo.setSemestreAtual(req.semestreAtual() != null ? req.semestreAtual().trim() : "");
        novo.setSenhaHash(passwordEncoder.encode(req.senha()));
        novo.setAceitouTermos(true);

        Usuario salvo = usuarioRepository.save(novo);
        return ResponseEntity.status(HttpStatus.CREATED).body(new UsuarioResponse(
                salvo.getId(),
                salvo.getNomeCompleto(),
                salvo.getEmail(),
                salvo.getCurso(),
                salvo.getInstituicaoEnsino(),
                salvo.getSemestreAtual()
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
                u.getId(),
                u.getNomeCompleto(),
                u.getEmail(),
                u.getCurso(),
                u.getInstituicaoEnsino(),
                u.getSemestreAtual()
        ));
    }

    @PutMapping("/perfil/{id}")
    public ResponseEntity<UsuarioResponse> atualizarPerfil(@PathVariable Long id, @RequestBody Usuario dados) {
        return usuarioRepository.findById(id)
                .map(usuario -> {
                    if (dados.getNomeCompleto() != null && !dados.getNomeCompleto().isBlank()) {
                        usuario.setNomeCompleto(dados.getNomeCompleto());
                    }
                    if (dados.getCurso() != null) {
                        usuario.setCurso(dados.getCurso());
                    }
                    if (dados.getInstituicaoEnsino() != null) {
                        usuario.setInstituicaoEnsino(dados.getInstituicaoEnsino());
                    }
                    if (dados.getSemestreAtual() != null && !dados.getSemestreAtual().isBlank()) {
                        usuario.setSemestreAtual(dados.getSemestreAtual().trim());
                    }
                    Usuario salvo = usuarioRepository.save(usuario);
                    return ResponseEntity.ok(new UsuarioResponse(
                            salvo.getId(),
                            salvo.getNomeCompleto(),
                            salvo.getEmail(),
                            salvo.getCurso(),
                            salvo.getInstituicaoEnsino(),
                            salvo.getSemestreAtual()
                    ));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/alterar-senha/{id}")
    public ResponseEntity<?> alterarSenha(@PathVariable Long id, @RequestBody AlterarSenhaRequest req) {
        if (req.senhaAtual() == null || req.senhaAtual().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe sua senha atual."));
        }

        if (req.novaSenha() == null || req.novaSenha().length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("erro", "A nova senha deve ter no mínimo 8 caracteres."));
        }

        if (req.senhaAtual().equals(req.novaSenha())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "A nova senha deve ser diferente da senha atual."));
        }

        Optional<Usuario> opt = usuarioRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Usuario usuario = opt.get();
        if (!passwordEncoder.matches(req.senhaAtual(), usuario.getSenhaHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("erro", "Senha atual incorreta."));
        }

        usuario.setSenhaHash(passwordEncoder.encode(req.novaSenha()));
        usuarioRepository.save(usuario);
        return ResponseEntity.ok(Map.of("mensagem", "Senha alterada com sucesso!"));
    }

    @PostMapping("/recuperar-senha/solicitar")
    public ResponseEntity<?> solicitarRecuperacao(@RequestBody SolicitarRecuperacaoRequest req) {
        if (req.email() == null || req.email().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o e-mail cadastrado."));
        }

        String emailNormalizado = req.email().trim().toLowerCase();
        if (!usuarioRepository.existsByEmail(emailNormalizado)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", "Nenhuma conta encontrada com este e-mail."));
        }

        String codigo = String.format("%06d", secureRandom.nextInt(1_000_000));
        codigosRecuperacao.put(emailNormalizado, new CodigoRecuperacao(codigo, LocalDateTime.now().plusMinutes(15)));

        System.out.println("[ChronosAI] Código de recuperação para " + emailNormalizado + ": " + codigo);

        return ResponseEntity.ok(Map.of(
                "mensagem", "Código de verificação gerado com validade de 15 minutos.",
                "codigoDemo", codigo
        ));
    }

    @PostMapping("/recuperar-senha/redefinir")
    public ResponseEntity<?> redefinirSenha(@RequestBody RedefinirSenhaRequest req) {
        if (req.email() == null || req.email().isBlank() || req.codigo() == null || req.codigo().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Informe o e-mail e o código de verificação."));
        }

        if (req.novaSenha() == null || req.novaSenha().length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("erro", "A nova senha deve ter no mínimo 8 caracteres."));
        }

        String emailNormalizado = req.email().trim().toLowerCase();
        CodigoRecuperacao registro = codigosRecuperacao.get(emailNormalizado);

        if (registro == null || registro.expiraEm().isBefore(LocalDateTime.now())) {
            codigosRecuperacao.remove(emailNormalizado);
            return ResponseEntity.badRequest().body(Map.of("erro", "Código expirado ou inexistente. Solicite um novo código."));
        }

        if (!registro.codigo().equals(req.codigo().trim())) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Código de verificação inválido."));
        }

        Optional<Usuario> opt = usuarioRepository.findByEmail(emailNormalizado);
        if (opt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("erro", "Usuário não encontrado."));
        }

        Usuario usuario = opt.get();
        usuario.setSenhaHash(passwordEncoder.encode(req.novaSenha()));
        usuarioRepository.save(usuario);
        codigosRecuperacao.remove(emailNormalizado);

        return ResponseEntity.ok(Map.of("mensagem", "Senha redefinida com sucesso! Você já pode fazer login."));
    }
}