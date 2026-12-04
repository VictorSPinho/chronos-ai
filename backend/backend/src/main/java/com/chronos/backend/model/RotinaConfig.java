package com.chronos.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "rotina_config")
public class RotinaConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private Long usuarioId;

    @Column(columnDefinition = "TEXT")
    private String gradeJson;

    private Integer limiteEstudoContinuo = 3;
    private Integer antecedenciaEntrega = 2;

    @Column(columnDefinition = "TEXT")
    private String diasInativosJson = "[]";

    public RotinaConfig() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUsuarioId() {
        return usuarioId;
    }

    public void setUsuarioId(Long usuarioId) {
        this.usuarioId = usuarioId;
    }

    public String getGradeJson() {
        return gradeJson;
    }

    public void setGradeJson(String gradeJson) {
        this.gradeJson = gradeJson;
    }

    public Integer getLimiteEstudoContinuo() {
        return limiteEstudoContinuo;
    }

    public void setLimiteEstudoContinuo(Integer limiteEstudoContinuo) {
        this.limiteEstudoContinuo = limiteEstudoContinuo;
    }

    public Integer getAntecedenciaEntrega() {
        return antecedenciaEntrega;
    }

    public void setAntecedenciaEntrega(Integer antecedenciaEntrega) {
        this.antecedenciaEntrega = antecedenciaEntrega;
    }

    public String getDiasInativosJson() {
        return diasInativosJson;
    }

    public void setDiasInativosJson(String diasInativosJson) {
        this.diasInativosJson = diasInativosJson;
    }
}
