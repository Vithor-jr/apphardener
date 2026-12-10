# Relação com as disciplinas do módulo

## Segurança de Aplicações Web e Móveis
- Checklist cobre falhas de autenticação, controle de acesso, XSS, SQL Injection, CSRF, upload e SSRF.
- Verificação de cabeçalhos, cookies e CORS.
- A própria ferramenta aplica as defesas (ver modelagem de ameaças).

## Projeto e Desenvolvimento de Código Seguro
- Referências a OWASP Top 10:2025 e CWE em cada controle.
- Modelagem de ameaças STRIDE.
- Argon2id, autorização por dono, validação de entrada, negação por padrão.
- Testes de segurança automatizados e auditoria de dependências no CI (parte do Secure SDLC).

## Segurança de Redes
- Inventário de superfície de ataque: endpoints, serviços e portas expostas.
- Regras para bancos de dados e acesso remoto expostos à internet.
- Proteção SSRF: faixas de IP reservadas, DNS rebinding, metadados de nuvem.

A parte de redes é a mais leve: o inventário é declarado pela equipe, sem enumeração automática.

## Evoluções possíveis
- Equipes e papéis (analista, desenvolvedor, leitor).
- Importar resultados de ferramentas como nmap, npm audit ou Semgrep.
- Prazo e responsável por achado.
- MFA e confirmação de e-mail.
- Checklist para aplicações móveis (OWASP MASVS).
