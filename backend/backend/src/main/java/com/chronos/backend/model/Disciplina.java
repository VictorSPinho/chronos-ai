package com.chronos.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "disciplinas")
public class Disciplina {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long usuarioId;

    @Column(nullable = false)
    private String nome;

    private String codigo;
    private String professor;
    private String semestre = "2026.2";
    private Integer cargaHoraria = 60;
    private Integer dificuldade = 3; // 1 a 5
    private Integer faltas = 0;
    private String cor = "#6366f1";
    private Boolean arquivada = false;
    private String ementaUrl;

    public Disciplina() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public String getCodigo() { return codigo; }
    public void setCodigo(String codigo) { this.codigo = codigo; }

    public String getProfessor() { return professor; }
    public void setProfessor(String professor) { this.professor = professor; }

    public String getSemestre() { return semestre; }
    public void setSemestre(String semestre) { this.semestre = semestre; }

    public Integer getCargaHoraria() { return cargaHoraria; }
    public void setCargaHoraria(Integer cargaHoraria) { this.cargaHoraria = cargaHoraria; }

    public Integer getDificuldade() { return dificuldade; }
    public void setDificuldade(Integer dificuldade) { this.dificuldade = dificuldade; }

    public Integer getFaltas() { return faltas; }
    public void setFaltas(Integer faltas) { this.faltas = faltas; }

    public String getCor() { return cor; }
    public void setCor(String cor) { this.cor = cor; }

    public Boolean getArquivada() { return arquivada; }
    public void setArquivada(Boolean arquivada) { this.arquivada = arquivada; }

    public String getEmentaUrl() { return ementaUrl; }
    public void setEmentaUrl(String ementaUrl) { this.ementaUrl = ementaUrl; }
}