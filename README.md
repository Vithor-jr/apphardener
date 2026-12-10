# AppHardener

Ferramenta leve de **diagnóstico e hardening de aplicações web** para equipes pequenas.
Projeto integrador do módulo Segurança Aplicada e Privacidade (Trilha 1).

## O que faz

| Requisito da trilha | Onde está |
|---|---|
| Cadastro de aplicação | Nome, URL, tecnologias, ambiente, exposição e sensibilidade dos dados |
| Checklist de análise | 37 controles em 9 categorias, com como verificar, como corrigir, OWASP Top 10:2025 e CWE |
| Registro de achados | Automático (checklist, superfície, verificação HTTP) e manual |
| Severidade e prioridade | Crítica a baixa; prioridade P1–P4 pelo contexto da aplicação |
| Recomendação de correção | Em todo achado |
| Visão consolidada | Pontuação, categorias, "corrigir primeiro" e evolução por dia |
| Acompanhamento | Aberto, em correção, resolvido, risco aceito (com justificativa) e histórico |
| Relatório | HTML (imprimível em PDF) e Markdown |
| Superfície de ataque | Inventário de endpoints e portas com regras de exposição |
| Verificação passiva | Um GET que avalia cabeçalhos e cookies, protegido contra SSRF |

## Como rodar

Requisitos: Node.js 22.9 ou mais novo e PostgreSQL 16 (ou Docker).

```bash
npm run setup          # instala as dependências e gera o .env com segredos aleatórios
docker compose up -d   # sobe o PostgreSQL na porta 5433
npm run build
npm start              # http://localhost:3000
```

Sem Docker, crie o usuário e o banco no seu PostgreSQL e ajuste `DATABASE_URL` no `.env`.
As tabelas são criadas na inicialização.

### Demonstração

```bash
npm run seed           # cria uma conta e uma aplicação de exemplo; a senha aparece no terminal
npm run demo-target    # em outro terminal: alvo mal configurado em http://localhost:8081
```

Para analisar `localhost`, defina `ALLOW_PRIVATE_TARGETS=true` no `.env` e reinicie.
Veja o [roteiro](docs/roteiro-demonstracao.md).

### Desenvolvimento

Com a API rodando (`npm start`), execute `npm run dev --prefix frontend` e abra http://localhost:5173.

### Testes

```bash
npm test                                   # unitários
TEST_DATABASE_URL=postgres://usuario:senha@localhost:5433/apphardener_test npm run test:e2e
npm run audit                              # vulnerabilidades em dependências
```

O teste de ponta a ponta **apaga o conteúdo** do banco indicado e usa a porta 8765.
Crie um banco só para ele: `docker compose exec db createdb -U apphardener apphardener_test`.

## Estrutura

```
backend/   API NestJS + PostgreSQL (SQL parametrizado, sem ORM)
  src/auth          sessão, CSRF, bloqueio de conta
  src/applications  cadastro, checklist, superfície
  src/checklist     catálogo de controles
  src/findings      achados, pontuação, prioridade
  src/scanner       proteção SSRF e análise de cabeçalhos
  src/report        relatórios com escape de saída
frontend/  interface React
docs/      arquitetura, ameaças, disciplinas e demonstração
examples/  alvo de demonstração
```

## Limites

O diagnóstico depende das respostas da equipe e de uma verificação passiva. Não é scanner de
vulnerabilidades, DAST nem pentest. Analise somente sistemas que você tem autorização para testar.

O protótipo foi pensado para uso local. Antes de publicá-lo na internet, leia os riscos residuais
em [modelagem de ameaças](docs/modelagem-de-ameacas.md).
