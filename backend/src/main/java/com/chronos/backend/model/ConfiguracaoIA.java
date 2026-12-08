package com.chronos.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "configuracao_ia")
public class ConfiguracaoIA {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String provedor; // "GEMINI" ou "OPENAI"

    @Column(length = 500)
    private String apiKey;

    private Integer limiteHorasDia = 3;

    private Long usuarioId;

    public ConfiguracaoIA() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getProvedor() {
        return provedor;
    }

    public void setProvedor(String provedor) {
        this.provedor = provedor;
    }

    public String getApiKey() {
        return apiKey;
    }

    public void setApiKey(String apiKey) {
        this.apiKey = apiKey;
    }

    public Integer getLimiteHorasDia() {
        return limiteHorasDia;
    }

    public void setLimiteHorasDia(Integer limiteHorasDia) {
        this.limiteHorasDia = limiteHorasDia;
    }

    public Long getUsuarioId() {
        return usuarioId;
    }

    public void setUsuarioId(Long usuarioId) {
        this.usuarioId = usuarioId;
    }
}
