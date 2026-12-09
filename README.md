# ChronosAI — Plataforma de Gestão de Tempo Acadêmico

O **ChronosAI** é uma aplicação web full-stack desenvolvida para auxiliar estudantes universitários na organização de disciplinas, prazos de tarefas e provas, rotina semanal e planejamento de estudos com suporte à arquitetura **BYOK (Bring Your Own Key)**.

## Funcionalidades Principais

- **Autenticação e Perfil Acadêmico:** cadastro e login multiusuário com senhas criptografadas (BCrypt), controle dinâmico de semestre letivo, edição de perfil, alteração de senha e recuperação de acesso por código de verificação.
- **Dashboard Dinâmico:** visão consolidada com tarefas pendentes, vencimentos críticos, ofensiva (streak) diária, carga horária semanal, barra de progresso do semestre e central de notificações em tempo real.
- **Gestão de Disciplinas e Tarefas (CRUD):** cadastro, edição, filtragem por status/semestre e persistência completa de matérias, tarefas e provas.
- **Matriz de Rotina:** definição visual de turnos disponíveis, compromissos fixos, horários de lazer, limite de estudo contínuo e dias inativos.
- **Agenda Inteligente (BYOK):** alocação automática de blocos de estudo a partir da data atual até o prazo de cada entrega, utilizando a chave de API do próprio usuário (Google Gemini ou OpenAI) com fallback heurístico local.
- **Modo Foco & Dia:** linha do tempo diária integrada a um cronômetro Pomodoro (50/10 e 25/5).
- **Relatórios e Simulador de Notas:** acompanhamento de horas planejadas vs. concluídas, execução por disciplina e cálculo em tempo real da nota necessária para aprovação.

## Tecnologias Utilizadas

- **Frontend:** React, Vite, Lucide React, CSS3 (suporte a tema claro e escuro)
- **Backend:** Java, Spring Boot, Spring Data JPA, Spring Security Crypto (BCrypt)
- **Banco de Dados:** PostgreSQL

## Estrutura do Projeto

```text
├── backend/    # API REST em Java + Spring Boot
├── frontend/   # Interface web em React + Vite
└── README.md   # Documentação de execução local
```

## Pré-requisitos

Antes de iniciar, certifique-se de ter instalado na máquina:

- **Java JDK 17** ou superior
- **Node.js 18** ou superior (com `npm`)
- **PostgreSQL** instalado e em execução
- **Git**

## Como Executar Localmente

### 1. Clone o repositório

```bash
git clone [https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git](https://github.com/VictorSPinho/chronos-ai.git)
cd SEU-REPOSITORIO
```

### 2. Configure o Banco de Dados (PostgreSQL)

Crie um banco de dados vazio no PostgreSQL (por exemplo, `chronos_db`) e verifique as credenciais no arquivo `backend/src/main/resources/application.properties`:

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/chronos_db
spring.datasource.username=postgres
spring.datasource.password=SUA_SENHA_DO_POSTGRES
spring.jpa.hibernate.ddl-auto=update
```

> As tabelas são criadas e atualizadas automaticamente pelo Hibernate na primeira execução do backend.

### 3. Execute o Backend (Spring Boot)

Abra um terminal na pasta `backend` e execute:

**No Windows (PowerShell ou CMD):**
```bash
cd backend
.\mvnw spring-boot:run
```

**No Linux / macOS:**
```bash
cd backend
./mvnw spring-boot:run
```

A API estará disponível em `http://localhost:8080`.

### 4. Execute o Frontend (React + Vite)

Em um segundo terminal, acesse a pasta `frontend`, instale as dependências e inicie o servidor de desenvolvimento:

```bash
cd frontend
npm install
npm run dev
```

Acesse a aplicação no navegador pelo endereço exibido no terminal (por padrão, `http://localhost:5173`).

## Uso da Inteligência Artificial (BYOK)

O sistema funciona imediatamente em **modo heurístico local** sem exigir configuração externa. Para utilizar a geração de agenda via LLM, acesse **Config & BYOK** na plataforma, selecione **Google Gemini** ou **OpenAI** e insira sua própria chave de API.

## Autor

**Victor Santos Pinho**  
Bacharelado em Sistemas de Informação — Instituto Federal de Sergipe (IFS) – Campus Lagarto