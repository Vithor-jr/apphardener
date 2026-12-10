# Roteiro de demonstração (cerca de 8 minutos)

Preparação: `ALLOW_PRIVATE_TARGETS=true` no `.env`; `npm run seed`; `npm start`;
em outro terminal, `npm run demo-target`.

1. **Problema** (1 min): equipes pequenas não sabem o que têm, o que falta e o que corrigir primeiro.
2. **Aplicação de exemplo** (1 min): pontuação, categorias e "corrigir primeiro".
3. **Checklist** (2 min): marcar um controle como ausente e mostrar o achado criado, com OWASP e CWE.
4. **Superfície** (1 min): adicionar o serviço `6379/tcp` exposto à internet.
5. **Verificação HTTP** (1 min): analisar `http://localhost:8081`. Encerrar o alvo, subir
   `npm run demo-target -- --hardened` e verificar de novo: os achados de cabeçalho são resolvidos.
   O de HTTPS continua aberto, e o alvo é local sem TLS.
6. **Correção** (1 min): resolver um achado, aceitar outro com justificativa, baixar o relatório.
7. **Segurança da própria ferramenta** (1 min): tentar `http://169.254.169.254` (bloqueado) e rodar `npm test`.

## Perguntas prováveis

| Pergunta | Onde estudar a resposta |
|---|---|
| Por que cookie e não `localStorage`? | `auth.controller.ts` |
| Se o cookie é SameSite=Strict, para que token CSRF? | Defesa em profundidade; `auth.guard.ts` |
| Como impedem que um usuário veja dados de outro? | `getOwned` em `applications.service.ts` |
| O que é DNS rebinding e como foi tratado? | `ssrf-guard.ts` e `fetch-headers.ts` |
| Como a prioridade é calculada? Por que não CVSS? | `scoring.ts` e `arquitetura.md` |
| Por que não é um scanner? | Escopo da trilha: assistente de diagnóstico |

## Sugestão de entregas parciais

1. Modelagem de ameaças, cadastro de usuário e de aplicação.
2. Checklist, achados e prioridade.
3. Visão consolidada, acompanhamento e relatório.
4. Superfície de ataque, verificação HTTP, testes e apresentação.
