package com.chronos.backend.service;

import com.chronos.backend.model.BlocoAgenda;
import com.chronos.backend.model.ConfiguracaoIA;
import com.chronos.backend.model.RotinaConfig;
import com.chronos.backend.model.Tarefa;
import com.chronos.backend.repository.BlocoAgendaRepository;
import com.chronos.backend.repository.ConfiguracaoIARepository;
import com.chronos.backend.repository.RotinaConfigRepository;
import com.chronos.backend.repository.TarefaRepository;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class CronogramaIAService {

    private static final String[] DIAS_NOMES = {
            "Segunda-feira", "Terça-feira", "Quarta-feira",
            "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"
    };

    private final TarefaRepository tarefaRepository;
    private final BlocoAgendaRepository blocoAgendaRepository;
    private final ConfiguracaoIARepository configRepository;
    private final RotinaConfigRepository rotinaRepository;
    private final RestClient restClient;

    public CronogramaIAService(TarefaRepository tarefaRepository,
                               BlocoAgendaRepository blocoAgendaRepository,
                               ConfiguracaoIARepository configRepository,
                               RotinaConfigRepository rotinaRepository) {
        this.tarefaRepository = tarefaRepository;
        this.blocoAgendaRepository = blocoAgendaRepository;
        this.configRepository = configRepository;
        this.rotinaRepository = rotinaRepository;
        this.restClient = RestClient.create();
    }

    @Transactional
    public List<BlocoAgenda> gerarCronograma(Long usuarioId) {
        LocalDate hoje = LocalDate.now();

        List<Tarefa> pendentes = tarefaRepository.findByUsuarioIdAndStatus(usuarioId, "PENDENTE")
                .stream()
                .filter(t -> {
                    LocalDate prazo = parseDataSegura(t.getPrazoEntrega());
                    return prazo == null || !prazo.isBefore(hoje);
                })
                .toList();

        if (pendentes.isEmpty()) {
            blocoAgendaRepository.deleteByUsuarioId(usuarioId);
            return Collections.emptyList();
        }

        ConfiguracaoIA config = configRepository.findByUsuarioId(usuarioId).orElse(null);
        int limiteHoras = (config != null && config.getLimiteHorasDia() != null) ? config.getLimiteHorasDia() : 3;

        RotinaConfig rotina = rotinaRepository.findByUsuarioId(usuarioId).orElse(null);
        List<SlotDisponivel> slotsLivres = extrairSlotsDisponiveis(rotina, hoje);
        int limiteContinuo = (rotina != null && rotina.getLimiteEstudoContinuo() != null)
                ? rotina.getLimiteEstudoContinuo()
                : limiteHoras;

        List<BlocoAgenda> blocosGerados = new ArrayList<>();

        if (config != null && config.getApiKey() != null && !config.getApiKey().isBlank()) {
            try {
                String prompt = montarPrompt(pendentes, slotsLivres, limiteContinuo, hoje);
                String respostaIA = "OPENAI".equalsIgnoreCase(config.getProvedor())
                        ? chamarOpenAI(config.getApiKey(), prompt)
                        : chamarGemini(config.getApiKey(), prompt);

                blocosGerados = interpretarResposta(respostaIA, pendentes, hoje);
            } catch (Exception e) {
                System.err.println("Erro ao chamar API de IA (usando fallback local): " + e.getMessage());
            }
        }

        if (blocosGerados.isEmpty()) {
            blocosGerados = gerarFallbackHeuristico(pendentes, slotsLivres, limiteContinuo);
        }

        blocosGerados.forEach(b -> b.setUsuarioId(usuarioId));

        blocoAgendaRepository.deleteByUsuarioId(usuarioId);
        blocoAgendaRepository.flush();
        return blocoAgendaRepository.saveAll(blocosGerados);
    }

    private String montarPrompt(List<Tarefa> tarefas, List<SlotDisponivel> slotsLivres, int limiteContinuo, LocalDate hoje) {
        StringBuilder sb = new StringBuilder();
        sb.append("Você é um assistente acadêmico especialista em gestão de tempo.\n");
        sb.append("A data de hoje é ").append(hoje).append(".\n");
        sb.append("Organize as tarefas abaixo em blocos de estudo respeitando o limite máximo de ")
          .append(limiteContinuo).append(" horas contínuas por bloco.\n");
        sb.append("REGRAS OBRIGATÓRIAS:\n");
        sb.append("1. Agende EXCLUSIVAMENTE nas datas e horários disponíveis listados abaixo (NUNCA antes de ")
          .append(hoje).append(").\n");
        sb.append("2. Agende cada tarefa sempre até a sua data de prazo (nunca depois do prazo).\n\n");
        sb.append("Datas e horários disponíveis:\n");

        int limiteSlotsPrompt = Math.min(slotsLivres.size(), 21);
        for (int i = 0; i < limiteSlotsPrompt; i++) {
            SlotDisponivel s = slotsLivres.get(i);
            sb.append(String.format("- %s | %s: %02d:00 - %02d:00\n",
                    s.data, s.diaSemana, s.horaInicio, s.horaFim));
        }

        sb.append("\nPriorize prazos mais próximos e maior dificuldade.\n\n");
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
        sb.append("DataISO | DiaSemana | Horario | Disciplina | Atividade | Justificativa\n");
        sb.append("Exemplo:\n");
        sb.append(hoje).append(" | ")
          .append(DIAS_NOMES[hoje.getDayOfWeek().getValue() - 1])
          .append(" | 14:00 - 16:00 | Banco de Dados | Estudar normalização | Prazo próximo e dificuldade alta");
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

    private List<BlocoAgenda> interpretarResposta(String texto, List<Tarefa> pendentes, LocalDate hoje) {
        List<BlocoAgenda> blocos = new ArrayList<>();
        if (texto == null || texto.isBlank()) return blocos;

        String[] linhas = texto.split("\n");
        for (String linha : linhas) {
            String limpa = linha.replaceAll("^[-*•\\s]+", "").trim();
            if (!limpa.contains("|")) continue;

            String[] partes = limpa.split("\\|");
            if (partes.length < 4) continue;

            BlocoAgenda bloco = new BlocoAgenda();
            LocalDate dataBloco;

            if (partes.length >= 5 && partes[0].trim().matches("\\d{4}-\\d{2}-\\d{2}")) {
                dataBloco = parseDataSegura(partes[0].trim());
                if (dataBloco == null || dataBloco.isBefore(hoje)) {
                    continue;
                }
                bloco.setData(dataBloco.toString());
                bloco.setDiaSemana(DIAS_NOMES[dataBloco.getDayOfWeek().getValue() - 1]);
                bloco.setHorario(partes[2].trim());
                bloco.setDisciplina(partes[3].trim());
                bloco.setAtividade(partes[4].trim());
                bloco.setJustificativaIa(partes.length >= 6 ? partes[5].trim() : "Alocado dinamicamente pela IA (BYOK).");
            } else {
                String diaTexto = partes[0].trim();
                dataBloco = proximaDataParaDiaSemana(diaTexto, hoje);
                bloco.setData(dataBloco.toString());
                bloco.setDiaSemana(DIAS_NOMES[dataBloco.getDayOfWeek().getValue() - 1]);
                bloco.setHorario(partes[1].trim());
                bloco.setDisciplina(partes[2].trim());
                bloco.setAtividade(partes[3].trim());
                bloco.setJustificativaIa(partes.length >= 5 ? partes[4].trim() : "Alocado dinamicamente pela IA (BYOK).");
            }

            Tarefa tarefaVinculada = pendentes.stream()
                    .filter(t -> t.getTitulo() != null && t.getTitulo().equalsIgnoreCase(bloco.getAtividade()))
                    .findFirst()
                    .orElseGet(() -> pendentes.stream()
                            .filter(t -> t.getDisciplina() != null && t.getDisciplina().equalsIgnoreCase(bloco.getDisciplina()))
                            .findFirst()
                            .orElse(null));

            if (tarefaVinculada != null) {
                LocalDate prazo = parseDataSegura(tarefaVinculada.getPrazoEntrega());
                if (prazo != null && dataBloco.isAfter(prazo)) {
                    continue;
                }
                bloco.setTarefa(tarefaVinculada);
            }

            blocos.add(bloco);
        }
        return blocos;
    }

    private List<BlocoAgenda> gerarFallbackHeuristico(List<Tarefa> pendentes, List<SlotDisponivel> slotsLivres, int limiteContinuo) {
        List<BlocoAgenda> blocos = new ArrayList<>();
        if (slotsLivres.isEmpty()) return blocos;

        List<Tarefa> ordenadas = new ArrayList<>(pendentes);
        ordenadas.sort(Comparator
                .comparing(Tarefa::getPrazoEntrega, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(t -> "ALTA".equalsIgnoreCase(t.getPrioridade()) ? 0 : "MEDIA".equalsIgnoreCase(t.getPrioridade()) ? 1 : 2));

        boolean[] slotUsado = new boolean[slotsLivres.size()];

        for (Tarefa t : ordenadas) {
            int horasRestantes = (t.getHorasEstimadas() != null && t.getHorasEstimadas() > 0) ? t.getHorasEstimadas() : 2;
            LocalDate prazo = parseDataSegura(t.getPrazoEntrega());

            for (int i = 0; i < slotsLivres.size() && horasRestantes > 0; i++) {
                if (slotUsado[i]) continue;

                SlotDisponivel slot = slotsLivres.get(i);
                if (prazo != null && slot.data.isAfter(prazo)) {
                    break;
                }

                int duracaoSlot = Math.max(1, slot.horaFim - slot.horaInicio);
                int alocado = Math.min(horasRestantes, Math.min(duracaoSlot, limiteContinuo));

                BlocoAgenda bloco = new BlocoAgenda();
                bloco.setData(slot.data.toString());
                bloco.setDiaSemana(slot.diaSemana);
                bloco.setHorario(String.format("%02d:00 - %02d:00", slot.horaInicio, slot.horaInicio + alocado));
                bloco.setDisciplina(t.getDisciplina());
                bloco.setAtividade(t.getTitulo());
                bloco.setJustificativaIa("Alocado em turno disponível da sua Rotina (limite contínuo: " + limiteContinuo + "h).");
                bloco.setTarefa(t);
                blocos.add(bloco);

                slotUsado[i] = true;
                horasRestantes -= alocado;
            }
        }
        return blocos;
    }

    private LocalDate parseDataSegura(Object valor) {
        if (valor == null) return null;
        if (valor instanceof LocalDate ld) return ld;
        String texto = valor.toString().trim();
        if (texto.length() >= 10) {
            texto = texto.substring(0, 10);
        }
        try {
            return LocalDate.parse(texto);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private LocalDate proximaDataParaDiaSemana(String diaTexto, LocalDate hoje) {
        String norm = Normalizer.normalize(diaTexto == null ? "" : diaTexto.toLowerCase(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String[] prefixos = {"seg", "ter", "qua", "qui", "sex", "sab", "dom"};
        int alvoIdx = -1;
        for (int i = 0; i < prefixos.length; i++) {
            if (norm.startsWith(prefixos[i])) {
                alvoIdx = i;
                break;
            }
        }
        if (alvoIdx == -1) return hoje;

        int hojeIdx = hoje.getDayOfWeek().getValue() - 1;
        int diff = (alvoIdx - hojeIdx + 7) % 7;
        return hoje.plusDays(diff);
    }

    private static class SlotDisponivel {
        LocalDate data;
        String diaSemana;
        int horaInicio;
        int horaFim;

        SlotDisponivel(LocalDate data, String diaSemana, int horaInicio, int horaFim) {
            this.data = data;
            this.diaSemana = diaSemana;
            this.horaInicio = horaInicio;
            this.horaFim = horaFim;
        }
    }

    private List<SlotDisponivel> extrairSlotsDisponiveis(RotinaConfig rotina, LocalDate hoje) {
        List<SlotDisponivel> slots = new ArrayList<>();

        if (rotina == null || rotina.getGradeJson() == null || rotina.getGradeJson().isBlank()) {
            for (int offset = 0; offset < 14; offset++) {
                LocalDate dataAtual = hoje.plusDays(offset);
                int idxDia = dataAtual.getDayOfWeek().getValue() - 1;
                slots.add(new SlotDisponivel(dataAtual, DIAS_NOMES[idxDia], 14, 18));
            }
            return slots;
        }

        String json = rotina.getGradeJson();
        String[][] turnos = {
                {"manha", "8", "12"},
                {"tarde", "14", "18"},
                {"noite", "19", "22"}
        };

        Map<String, String[]> mapaTurnos = new HashMap<>();
        for (String[] t : turnos) {
            Matcher m = Pattern.compile("\"" + t[0] + "\"\\s*:\\s*\\[(.*?)\\]").matcher(json);
            if (m.find()) {
                String[] valores = m.group(1).replace("\"", "").split(",");
                mapaTurnos.put(t[0], valores);
            }
        }

        for (int offset = 0; offset < 14; offset++) {
            LocalDate dataAtual = hoje.plusDays(offset);
            int idxDia = dataAtual.getDayOfWeek().getValue() - 1;

            for (String[] t : turnos) {
                String[] valores = mapaTurnos.get(t[0]);
                if (valores != null && valores.length > idxDia && "DISPONIVEL".equalsIgnoreCase(valores[idxDia].trim())) {
                    slots.add(new SlotDisponivel(dataAtual, DIAS_NOMES[idxDia], Integer.parseInt(t[1]), Integer.parseInt(t[2])));
                }
            }
        }
        return slots;
    }
}