# AppHardener

Ferramenta leve de **diagnóstico e hardening de aplicações web** para equipes pequenas.
Ela ajuda a responder três perguntas: *o que temos expostos?*, *o que falta proteger?* e *o que corrigir primeiro?*

> **Projeto Integrador de Segurança Aplicada — Trilha 1 (AppHardener)**
> Disciplina **ICC330 – Fundamentos de Cibersegurança e Desenvolvimento Seguro**
> Universidade Federal do Amazonas (UFAM) · Instituto de Computação · Módulo *Segurança Aplicada e Privacidade*

## Equipe

| Integrante | Matrícula |
|---|---|
| Vithor Junior da Encarnação Vitório | 22551641 |
| Ruthelene Rodrigues Farias | 22552011 |

## Sumário

1. [Visão geral](#visão-geral)
2. [Funcionalidades](#funcionalidades)
3. [Tecnologias](#tecnologias)
4. [Como executar](#como-executar)
5. [Demonstração](#demonstração)
6. [Testes](#testes)
7. [Configuração](#configuração)
8. [Estrutura do projeto](#estrutura-do-projeto)
9. [Como o diagnóstico funciona](#como-o-diagnóstico-funciona)
10. [Segurança da própria ferramenta](#segurança-da-própria-ferramenta)
11. [Relação com as disciplinas do módulo](#relação-com-as-disciplinas-do-módulo)
12. [Limitações e uso responsável](#limitações-e-uso-responsável)
13. [Evoluções possíveis](#evoluções-possíveis)
14. [Documentação complementar](#documentação-complementar)

## Visão geral

Equipes pequenas costumam não ter um processo para saber quais controles de segurança suas aplicações
implementam, quais riscos estão em aberto e em que ordem corrigi-los. O AppHardener organiza esse trabalho:

1. a equipe **cadastra uma aplicação** (tecnologias, ambiente, exposição e sensibilidade dos dados);
2. responde a um **checklist de 37 controles** alinhado ao OWASP Top 10:2025 e ao CWE;
3. a ferramenta **gera achados** com severidade, prioridade e recomendação de correção;
4. a equipe **acompanha a correção** e exporta um **relatório**.

Além do checklist, a ferramenta mantém um **inventário de superfície de ataque** e faz uma
**verificação HTTP passiva** (um único `GET`) de cabeçalhos e cookies do alvo.

O objetivo é um protótipo funcional, demonstrável e bem justificado — não uma solução de nível industrial.

## Funcionalidades

| Requisito da trilha | Como foi atendido |
|---|---|
| Cadastro de aplicação | Nome, URL, tecnologias, ambiente (desenvolvimento, homologação, produção), exposição (pública, interna, restrita) e sensibilidade dos dados |
| Checklist de análise | 37 controles em 9 categorias, cada um com risco, como verificar, como corrigir, OWASP Top 10:2025 e CWE |
| Registro de achados | Automático (checklist, superfície de ataque, verificação HTTP) e manual |
| Severidade e prioridade | Severidade de crítica a baixa; prioridade P1–P4 calculada pelo contexto da aplicação |
| Recomendação de correção | Presente em todo achado |
| Visão consolidada | Pontuação (0–100), cobertura, resumo por categoria, "corrigir primeiro" e evolução por dia |
| Acompanhamento | Estados *aberto*, *em correção*, *resolvido* e *risco aceito* (exige justificativa), com histórico de eventos |
| Relatório | HTML (imprimível em PDF) e Markdown, com escape de saída |
| Superfície de ataque | Inventário de endpoints e serviços/portas com regras de exposição (ex.: banco de dados, Redis ou RDP expostos à internet) |
| Verificação passiva | Um `GET` que avalia cabeçalhos de segurança, cookies e CORS, protegido contra SSRF |
| Contas de usuário | Cadastro, login, logout com revogação de sessão, bloqueio após tentativas falhas; cada aplicação pertence a uma conta |

### Categorias do checklist

| Categoria | Controles |
|---|---|
| Autenticação e sessão | 6 |
| Autorização | 4 |
| Validação de entrada | 6 |
| Segredos e credenciais | 3 |
| Dados sensíveis | 4 |
| Headers de segurança | 4 |
| Exposição e rede | 4 |
| Erros e registros | 4 |
| Dependências e entrega | 2 |
| **Total** | **37** |

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Backend | Node.js ≥ 22.9, [NestJS](https://nestjs.com/) 11, TypeScript |
| Banco de dados | PostgreSQL 16 com SQL parametrizado via `pg` (sem ORM) |
| Autenticação | JWT em cookie `HttpOnly`/`SameSite=Strict`, hash de senha Argon2id |
| Validação | `class-validator` / `class-transformer` com `whitelist` e `forbidNonWhitelisted` |
| Proteções HTTP | `helmet` (CSP, X-Frame-Options, Referrer-Policy etc.), `@nestjs/throttler`, `ipaddr.js` |
| Frontend | React 19, Vite 7, TypeScript |
| Testes | `node:test` (runner nativo do Node.js) |
| Infraestrutura local | Docker Compose (PostgreSQL) |

## Como executar

**Requisitos:** Node.js 22.9 ou mais novo e PostgreSQL 16 (ou Docker).

```bash
npm run setup          # instala as dependências e gera o .env com segredos aleatórios
docker compose up -d   # sobe o PostgreSQL na porta 5433 (somente em 127.0.0.1)
npm run build          # compila frontend e backend
npm start              # http://localhost:3000
```

- A API entrega também a interface compilada: há **uma única origem** e nenhum CORS habilitado.
- As tabelas são criadas automaticamente na inicialização (`backend/src/db/schema.sql`, idempotente).
- Sem Docker, crie o usuário e o banco no seu PostgreSQL e ajuste `DATABASE_URL` no `.env`.
- O `npm run setup` **não sobrescreve** um `.env` existente.

### Modo de desenvolvimento

Com a API rodando (`npm start`), em outro terminal:

```bash
npm run dev --prefix frontend   # http://localhost:5173
```

A origem `http://localhost:5173` já vem liberada no `.env` gerado por `npm run setup`.

## Demonstração

```bash
npm run seed           # cria uma conta e uma aplicação de exemplo; a senha aparece no terminal
npm run demo-target    # em outro terminal: alvo mal configurado em http://localhost:8081
```

Para analisar `localhost`, defina `ALLOW_PRIVATE_TARGETS=true` no `.env` e reinicie a API.
Use `npm run demo-target -- --hardened` para subir a versão corrigida do alvo e comparar os resultados.

O passo a passo (cerca de 8 minutos) está no [roteiro de demonstração](docs/roteiro-demonstracao.md).

## Testes

```bash
npm test                                   # testes unitários (15)
TEST_DATABASE_URL=postgres://usuario:senha@localhost:5433/apphardener_test npm run test:e2e   # ponta a ponta (14)
npm run audit                              # npm audit no backend e no frontend
```

> **Atenção:** o teste de ponta a ponta **apaga o conteúdo** do banco indicado em `TEST_DATABASE_URL`
> e usa a porta 8765. Crie um banco exclusivo para ele:
> `docker compose exec db createdb -U apphardener apphardener_test`.

O que é coberto:

| Tipo | Cobertura |
|---|---|
| Unitários | Proteção SSRF (faixas reservadas, esquemas, portas, DNS), análise de cabeçalhos, pontuação e prioridade, regras de superfície, escape de HTML/Markdown, validação de configuração |
| Ponta a ponta | Negação por padrão, headers de segurança, senha forte, bloqueio de conta, CSRF e Origin, validação sem vazamento de detalhes, IDOR, ciclo de vida dos achados, relatório com entrada escapada, logout com revogação |

## Configuração

Variáveis de ambiente (modelo em `.env.example`):

| Variável | Padrão | Descrição |
|---|---|---|
| `DATABASE_URL` | — (obrigatória) | String de conexão do PostgreSQL |
| `JWT_SECRET` | — (obrigatória) | Segredo das sessões; a API **não sobe** se tiver menos de 32 caracteres ou for o valor de exemplo |
| `POSTGRES_PASSWORD` | — | Senha usada pelo Docker Compose |
| `PORT` | `3000` | Porta da API |
| `HOST` | `127.0.0.1` | Interface em que a API escuta |
| `APP_ORIGIN` | `http://localhost:PORT,http://127.0.0.1:PORT` | Origens aceitas (checagem de `Origin` contra CSRF) |
| `COOKIE_SECURE` | `false` | Use `true` quando a aplicação for servida por HTTPS |
| `ALLOW_PRIVATE_TARGETS` | `false` | Permite que a verificação HTTP alcance localhost/rede privada. **Somente em laboratório** |

## Estrutura do projeto

```
backend/            API NestJS + PostgreSQL (SQL parametrizado, sem ORM)
  src/auth          sessão, CSRF, bloqueio de conta
  src/applications  cadastro, checklist, superfície de ataque
  src/checklist     catálogo dos 37 controles
  src/findings      achados, pontuação e prioridade
  src/scanner       proteção SSRF e análise de cabeçalhos
  src/report        relatórios com escape de saída
  src/db            conexão e esquema SQL
  src/common        filtro de erros, auditoria
  test/             testes unitários e de ponta a ponta
frontend/           interface React (abas: resumo, checklist, achados, superfície, verificação)
docs/               arquitetura, modelagem de ameaças, disciplinas e roteiro de demonstração
examples/           alvo de demonstração (demo-target.js)
scripts/            geração do .env
docker-compose.yml  PostgreSQL para desenvolvimento
```

### Principais endpoints

Todos sob o prefixo `/api`. Exceto `register` e `login`, exigem sessão (negação por padrão); métodos que alteram estado exigem o cabeçalho `X-CSRF-Token`.

| Método e rota | Função |
|---|---|
| `POST /auth/register`, `POST /auth/login` | Cadastro e login |
| `GET /auth/me`, `POST /auth/logout` | Sessão atual e encerramento (revoga o token) |
| `GET /catalog` | Catálogo de controles |
| `GET/POST /applications` | Listar e cadastrar aplicações |
| `GET/PUT/DELETE /applications/:id` | Visão consolidada, edição e remoção |
| `PUT /applications/:id/answers/:controlId` | Responder um controle do checklist |
| `POST/DELETE /applications/:id/components` | Inventário de superfície de ataque |
| `POST /applications/:id/findings`, `PUT .../findings/:findingId` | Achado manual e mudança de status |
| `POST /applications/:id/scan` | Verificação HTTP passiva (limite de 6 por minuto) |
| `GET /applications/:id/report?format=md` | Relatório (HTML por padrão, Markdown com `format=md`) |

## Como o diagnóstico funciona

**Pontuação (0–100).** Soma ponderada dos controles avaliados. Peso por severidade: crítica 8, alta 5,
média 3, baixa 1. Controle implementado vale 100% do peso, parcial 50% e ausente 0%.
"Não se aplica" e itens sem resposta ficam fora do cálculo, por isso a **cobertura** é exibida ao lado.

**Prioridade (P1–P4).** `severidade (4, 3, 2, 1) × exposição (pública 1,5; interna 1; restrita 0,75) × sensibilidade (baixa 1; média 1,2; alta 1,5)`.
P1 ≥ 6; P2 ≥ 4; P3 ≥ 2,5; P4 abaixo disso. Assim, a mesma falha pesa mais em uma aplicação pública
com dados sensíveis do que em uma interna com dados de baixa sensibilidade.

**Ciclo de vida dos achados.**

- Controle *ausente* cria um achado; *parcial* cria um achado com severidade um nível abaixo.
- Controle *implementado* ou *não se aplica* resolve o achado.
- Resolver um achado de checklist marca o controle como implementado.
- Um problema detectado de novo reabre o achado; *risco aceito* permanece aceito.

Os pesos são uma escolha de projeto, simples de explicar; não substituem um padrão como o CVSS.

## Segurança da própria ferramenta

A ferramenta aplica as defesas que recomenda. A análise completa está em
[docs/modelagem-de-ameacas.md](docs/modelagem-de-ameacas.md) (STRIDE). Resumo:

| Ameaça | Controle implementado |
|---|---|
| Adivinhação de senha | Argon2id, senha de 12 a 128 caracteres, limite por IP e bloqueio após 5 erros |
| Reuso de token após logout | `token_version` no banco e expiração de 1 hora |
| SQL Injection | Consultas parametrizadas e validação de UUID nas rotas |
| Mass assignment | `whitelist` + `forbidNonWhitelisted` |
| CSRF | Cookie `SameSite=Strict`, token por sessão e checagem de `Origin` |
| IDOR | Toda consulta passa por verificação de dono; recurso alheio responde 404 |
| XSS | Escape do React e do relatório, Content-Security-Policy restritiva |
| Vazamento em erros | Filtro global de exceções, sem stack trace |
| Negação de serviço | Throttling, corpo limitado a 50 kB, timeout na verificação do alvo |
| SSRF | Apenas `http`/`https`, portas restritas, IP validado e fixado (anti DNS rebinding), sem seguir redirecionamentos, link-local/metadados de nuvem sempre bloqueados |
| Rotas sem autenticação | Guard global que nega por padrão |
| Segredos fracos | A API recusa subir sem `JWT_SECRET` forte |

## Relação com as disciplinas do módulo

- **Segurança de Aplicações Web e Móveis:** o checklist cobre autenticação, controle de acesso, XSS, SQL Injection, CSRF, upload e SSRF; a verificação passiva avalia cabeçalhos, cookies e CORS.
- **Projeto e Desenvolvimento de Código Seguro:** referências ao OWASP Top 10:2025 e CWE em cada controle, modelagem de ameaças STRIDE, Argon2id, autorização por dono, validação de entrada, negação por padrão, testes de segurança automatizados e auditoria de dependências (`npm run audit`).
- **Segurança de Redes:** inventário de superfície de ataque (endpoints, serviços e portas), regras para bancos de dados e acesso remoto expostos à internet e proteção SSRF. É a parte mais leve do projeto: o inventário é declarado pela equipe, sem enumeração automática.

Detalhes em [docs/disciplinas.md](docs/disciplinas.md).

## Limitações e uso responsável

- O diagnóstico depende das respostas da equipe e de uma verificação passiva. **Não é scanner de vulnerabilidades, DAST nem pentest.**
- **Analise somente sistemas que você tem autorização para testar.** A declaração de autorização é registrada em log, mas não é comprovada.
- O protótipo foi pensado para **uso local**. Antes de publicá-lo na internet, leia os riscos residuais em [modelagem de ameaças](docs/modelagem-de-ameacas.md): enumeração de e-mails no cadastro, bloqueio de conta como negação de serviço, ausência de MFA e recuperação de senha, limite de requisições em memória, TLS não terminado pela aplicação, dados em repouso sem cifra e usuário do banco com privilégio de superusuário no Docker Compose.
- Não versione o arquivo `.env`: ele contém segredos (já está no `.gitignore`).

## Evoluções possíveis

- Equipes e papéis (analista, desenvolvedor, leitor).
- Importação de resultados de ferramentas como nmap, `npm audit` ou Semgrep.
- Prazo e responsável por achado.
- MFA e confirmação de e-mail.
- Checklist para aplicações móveis (OWASP MASVS).
- Pipeline de CI executando testes e auditoria de dependências.

## Documentação complementar

| Documento | Conteúdo |
|---|---|
| [docs/arquitetura.md](docs/arquitetura.md) | Arquitetura, cálculos e decisões de projeto |
| [docs/modelagem-de-ameacas.md](docs/modelagem-de-ameacas.md) | Ativos, fronteiras de confiança, STRIDE e riscos residuais |
| [docs/disciplinas.md](docs/disciplinas.md) | Mapeamento para as disciplinas do módulo |