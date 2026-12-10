# Arquitetura e decisões

```
Navegador (React) ──HTTP, cookie de sessão + X-CSRF-Token──▶ API NestJS ──SQL parametrizado──▶ PostgreSQL
                                                                │
                                                                └─ 1 GET validado ─▶ alvo autorizado
```

A API também entrega a interface compilada, então há uma única origem e nenhum CORS habilitado.

## Cálculos

**Pontuação (0–100):** soma ponderada dos controles avaliados. Peso por severidade: crítica 8,
alta 5, média 3, baixa 1. Implementado vale 100% do peso, parcial 50%, ausente 0%.
"Não se aplica" e itens sem resposta ficam fora; por isso a **cobertura** aparece ao lado.
A pontuação reflete o checklist: achados manuais, de superfície e da verificação HTTP não a alteram.

**Prioridade:** severidade (4, 3, 2, 1) × exposição (pública 1,5; interna 1; restrita 0,75)
× sensibilidade (baixa 1; média 1,2; alta 1,5). P1 ≥ 6; P2 ≥ 4; P3 ≥ 2,5; P4 abaixo disso.

Os pesos são uma escolha de projeto, simples de explicar. Não são um padrão como o CVSS.

## Ciclo de vida de um achado

- Controle "ausente" cria um achado; "parcial" cria com severidade um nível abaixo.
- Controle "implementado" ou "não se aplica" resolve o achado.
- Resolver um achado de checklist marca o controle como implementado.
- Problema detectado novamente reabre o achado. "Risco aceito" permanece aceito.

## Decisões

| Decisão | Motivo | Custo |
|---|---|---|
| SQL direto com `pg` | Parametrização visível na revisão; menos dependências | Esquema mantido à mão |
| Sessão JWT em cookie HttpOnly | Script não lê o token | Exige proteção CSRF |
| `token_version` no banco | Logout revoga de verdade | Uma consulta por requisição |
| Catálogo no código | Versionado e revisável | Não é editável pela interface |
| Verificação passiva | Dentro do escopo e de baixo risco | Não encontra falhas de lógica |
| `node:test` | Sem dependências de teste | Menos recursos que o Jest |
