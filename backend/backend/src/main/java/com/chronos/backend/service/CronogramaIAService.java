package com.chronos.backend.service;

import com.chronos.backend.model.BlocoAgenda;
import com.chronos.backend.model.ConfiguracaoIA;
import com.chronos.backend.model.Tarefa;
import com.chronos.backend.repository.BlocoAgendaRepository;
import com.chronos.backend.repository.ConfiguracaoIARepository;
import com.chronos.backend.repository.TarefaRepository;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class CronogramaIAService {

    private final TarefaRepository tarefaRepository;
    private final BlocoAgendaRepository blocoAgendaRepository;
    private final ConfiguracaoIARepository configRepository;
    private final RestClient restClient;

    public CronogramaIAService(TarefaRepository tarefaRepository,
                               BlocoAgendaRepository blocoAgendaRepository,
                               ConfiguracaoIARepository configRepository) {
        this.tarefaRepository = tarefaRepository;
        this.blocoAgendaRepository = blocoAgendaRepository;
        this.configRepository = configRepository;
        this.restClient = RestClient.create();
    }

    @Transactional
    public List<BlocoAgenda> gerarCronograma(Long usuarioId) {
        List<Tarefa> pendentes = tarefaRepository.findByUsuarioIdAndStatus(usuarioId, "PENDENTE");
        if (pendentes.isEmpty()) {
            blocoAgendaRepository.deleteByUsuarioId(usuarioId);
            return Collections.emptyList();
        }

        ConfiguracaoIA config = configRepository.findByUsuarioId(usuarioId).orElse(null);
        int limiteHoras = (config != null && config.getLimiteHorasDia() != null) ? config.getLimiteHorasDia() : 3;

        List<BlocoAgenda> blocosGerados = new ArrayList<>();

        if (config != null && config.getApiKey() != null && !config.getApiKey().isBlank()) {
            try {
                String prompt = montarPrompt(pendentes, limiteHoras);
                String respostaIA = "OPENAI".equalsIgnoreCase(config.getProvedor())
                        ? chamarOpenAI(config.getApiKey(), prompt)
                        : chamarGemini(config.getApiKey(), prompt);

                blocosGerados = interpretarResposta(respostaIA, pendentes);
            } catch (Exception e) {
                System.err.println("Erro ao chamar API de IA (usando fallback local): " + e.getMessage());
            }
        }

        if (blocosGerados.isEmpty()) {
            blocosGerados = gerarFallbackHeuristico(pendentes, limiteHoras);
        }

        blocosGerados.forEach(b -> b.setUsuarioId(usuarioId));

        blocoAgendaRepository.deleteByUsuarioId(usuarioId);
        return blocoAgendaRepository.saveAll(blocosGerados);
    }

    private String montarPrompt(List<Tarefa> tarefas, int limiteHoras) {
        StringBuilder sb = new StringBuilder();
        sb.append("Você é um assistente acadêmico especialista em gestão de tempo.\n");
        sb.append("Organize as tarefas abaixo em blocos de estudo semanais respeitando o limite de ")
          .append(limiteHoras).append(" horas por dia.\n");
        sb.append("Priorize prazos mais próximos e maior dificuldade.\n\n");
        sb.append("Tarefas pendentes:\n");

        for (Tarefa t : tarefas) {
            sb.append("- Disciplina: ").append(t.getDisciplina())
              .append(" | Tarefa: ").append(t.getTitulo())
              .append(" | Prazo: ").append(t.getPrazoEntrega())
              .append(" | Horas: ").append(t.getHorasEstimadas())
              .append(" | Dificuldade (1-5): ").append(t.getDificuldade())
              .append(" | Prioridade: ").append(t.getPrioridade()).append("\n");
        }

        sb.append("\nResponda APENAS com as linhas do cronograma, uma por linha, exatamente neste formato (sem markdown, sem cabeçalho):\n");
        sb.append("DiaSemana | Horario | Disciplina | Atividade | Justificativa\n");
        sb.append("Exemplo:\n");
        sb.append("Segunda-feira | 19:00 - 21:00 | Banco de Dados | Estudar normalização | Prazo próximo e dificuldade alta");
        return sb.toString();
    }

    private String chamarGemini(String apiKey, String prompt) {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey.trim();

        Map<String, Object> body = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(Map.of("text", prompt)))
                )
        );

        Map<?, ?> response = restClient.post()
                .uri(url)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);

        List<?> candidates = (List<?>) response.get("candidates");
        Map<?, ?> firstCandidate = (Map<?, ?>) candidates.get(0);
        Map<?, ?> content = (Map<?, ?>) firstCandidate.get("content");
        List<?> parts = (List<?>) content.get("parts");
        Map<?, ?> firstPart = (Map<?, ?>) parts.get(0);
        return (String) firstPart.get("text");
    }

    private String chamarOpenAI(String apiKey, String prompt) {
        String url = "https://api.openai.com/v1/chat/completions";

        Map<String, Object> body = Map.of(
                "model", "gpt-4o-mini",
                "messages", List.of(Map.of("role", "user", "content", prompt))
        );

        Map<?, ?> response = restClient.post()
                .uri(url)
                .header("Authorization", "Bearer " + apiKey.trim())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(Map.class);

        List<?> choices = (List<?>) response.get("choices");
        Map<?, ?> firstChoice = (Map<?, ?>) choices.get(0);
        Map<?, ?> message = (Map<?, ?>) firstChoice.get("message");
        return (String) message.get("content");
    }

    private List<BlocoAgenda> interpretarResposta(String texto, List<Tarefa> pendentes) {
        List<BlocoAgenda> blocos = new ArrayList<>();
        if (texto == null || texto.isBlank()) return blocos;

        String[] linhas = texto.split("\n");
        for (String linha : linhas) {
            String limpa = linha.replaceAll("^[-*•\\s]+", "").trim();
            if (!limpa.contains("|")) continue;

            String[] partes = limpa.split("\\|");
            if (partes.length >= 4) {
                BlocoAgenda bloco = new BlocoAgenda();
                bloco.setDiaSemana(partes[0].trim());
                bloco.setHorario(partes[1].trim());
                bloco.setDisciplina(partes[2].trim());
                bloco.setAtividade(partes[3].trim());
                bloco.setJustificativaIa(partes.length >= 5 ? partes[4].trim() : "Alocado dinamicamente pela IA (BYOK).");

                // Vincula à tarefa correspondente se encontrar pela disciplina
                pendentes.stream()
                        .filter(t -> t.getDisciplina().equalsIgnoreCase(bloco.getDisciplina()))
                        .findFirst()
                        .ifPresent(bloco::setTarefa);

                blocos.add(bloco);
            }
        }
        return blocos;
    }

    private List<BlocoAgenda> gerarFallbackHeuristico(List<Tarefa> pendentes, int limiteHoras) {
        List<Tarefa> ordenadas = new ArrayList<>(pendentes);
        ordenadas.sort(Comparator.comparing(Tarefa::getPrazoEntrega));

        String[] dias = {"Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"};
        List<BlocoAgenda> blocos = new ArrayList<>();

        int diaIdx = 0;
        for (Tarefa t : ordenadas) {
            BlocoAgenda bloco = new BlocoAgenda();
            bloco.setDiaSemana(dias[diaIdx % dias.length]);
            int duracao = Math.min(t.getHorasEstimadas() != null ? t.getHorasEstimadas() : 2, limiteHoras);
            int horaFim = 19 + duracao;
            bloco.setHorario("19:00 - " + horaFim + ":00");
            bloco.setDisciplina(t.getDisciplina());
            bloco.setAtividade(t.getTitulo());
            bloco.setJustificativaIa("Ordenado por prioridade de prazo (" + t.getPrazoEntrega() + ") e dificuldade " + t.getDificuldade() + "/5.");
            bloco.setTarefa(t);
            blocos.add(bloco);
            diaIdx++;
        }
        return blocos;
    }
}