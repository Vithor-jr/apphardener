# Modelagem de ameaças (STRIDE)

## Ativos
Contas de usuários; diagnósticos (um mapa das fraquezas de cada aplicação, portanto sensível);
segredo de assinatura das sessões; a rede onde a API roda.

## Fronteiras de confiança
1. Navegador → API
2. API → banco de dados
3. API → alvo da verificação HTTP (destino escolhido pelo usuário)

## Ameaças e controles

| STRIDE | Ameaça | Controle | Teste |
|---|---|---|---|
| Spoofing | Adivinhar senhas | Argon2id, limite por IP, bloqueio após 5 erros | e2e |
| Spoofing | Reusar token após logout | `token_version`, expiração de 1 h | e2e |
| Tampering | SQL Injection | Consultas parametrizadas, validação de UUID | e2e (entrada malformada) |
| Tampering | Mass assignment | `whitelist` + `forbidNonWhitelisted` | e2e |
| Tampering | CSRF | SameSite=Strict, token por sessão, checagem de Origin | e2e |
| Repudiation | Negar uma ação | Tabela `audit_log` e histórico de achados | revisão |
| Information disclosure | IDOR | Toda consulta passa por `getOwned` (dono); resposta 404 | e2e |
| Information disclosure | XSS na interface ou relatório | Escape do React, escape no relatório, CSP | unitário, e2e |
| Information disclosure | Stack trace em erro | Filtro global de exceções | e2e |
| Information disclosure | Valor de cookie ou token na URL do alvo armazenado | Só o nome do cookie e a URL sem consulta são guardados | unitário, e2e |
| Denial of service | Excesso de requisições ou corpo grande | Throttling, corpo de 50 kB, limites por conta, timeout no alvo | e2e (tamanho) |
| Elevation of privilege | SSRF para rede interna ou metadados | Esquema e porta restritos, IP validado e fixado, sem redirecionar | unitário, e2e |
| Elevation of privilege | Rota nova sem autenticação | Guard global: nega por padrão | e2e |

## Riscos residuais (conhecidos e não tratados)

- **Enumeração de e-mails no cadastro:** a recusa indica que o e-mail já pode existir. Resolver exige confirmação por e-mail.
- **Bloqueio de conta como negação de serviço:** quem sabe o e-mail pode bloqueá-lo por 15 minutos.
- **Sem MFA** nem recuperação de senha.
- **Lista de senhas comuns mínima:** o ideal é consultar uma base de senhas vazadas.
- **Limite de requisições em memória:** não é compartilhado entre instâncias; atrás de proxy, é preciso configurar `trust proxy`.
- **Verificação HTTP:** um usuário autenticado pode consultar cabeçalhos de qualquer host público nas portas permitidas. A declaração de autorização é registrada em log, mas não é comprovada.
- **`ALLOW_PRIVATE_TARGETS=true`** permite alcançar a rede interna. Use apenas em laboratório.
- **TLS** não é terminado pela aplicação: em produção, use um proxy HTTPS e `COOKIE_SECURE=true`.
- **Dados em repouso** não são cifrados pela aplicação.
- **Usuário do banco** criado pelo Docker Compose é superusuário; em produção, crie um com privilégio mínimo.
- **Sem compartilhamento em equipe:** cada aplicação pertence a uma única conta.
