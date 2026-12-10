export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface Control {
  id: string;
  category: string;
  title: string;
  severity: Severity;
  owasp: string;
  cwe: string;
  risk: string;
  verify: string;
  fix: string;
}

const OWASP: Record<string, string> = {
  A01: 'A01:2025 Broken Access Control',
  A02: 'A02:2025 Security Misconfiguration',
  A03: 'A03:2025 Software Supply Chain Failures',
  A04: 'A04:2025 Cryptographic Failures',
  A05: 'A05:2025 Injection',
  A06: 'A06:2025 Insecure Design',
  A07: 'A07:2025 Authentication Failures',
  A08: 'A08:2025 Software or Data Integrity Failures',
  A09: 'A09:2025 Security Logging & Alerting Failures',
  A10: 'A10:2025 Mishandling of Exceptional Conditions',
};

function c(
  id: string, category: string, severity: Severity, owasp: string, cwe: number,
  title: string, risk: string, verify: string, fix: string,
): Control {
  return { id, category, severity, owasp: OWASP[owasp], cwe: `CWE-${cwe}`, title, risk, verify, fix };
}

const AUTH = 'Autenticação e sessão';
const AUTHZ = 'Autorização';
const INPUT = 'Validação de entrada';
const SECRETS = 'Segredos e credenciais';
const DATA = 'Dados sensíveis';
const HEADERS = 'Headers de segurança';
const EXPOSURE = 'Exposição e rede';
const ERRORS = 'Erros e registros';
const SUPPLY = 'Dependências e entrega';

export const CATALOG: Control[] = [
  c('AUTH-01', AUTH, 'critical', 'A04', 916, 'Senhas armazenadas com hash lento e sal',
    'Um vazamento do banco revela as senhas dos usuários.',
    'Inspecione a coluna de senhas e o código de cadastro.',
    'Use Argon2id, scrypt ou bcrypt. Nunca texto puro, MD5 ou SHA simples.'),
  c('AUTH-02', AUTH, 'high', 'A07', 307, 'Proteção contra força bruta no login',
    'Senhas podem ser adivinhadas por tentativas automatizadas.',
    'Erre a senha várias vezes seguidas e veja se há bloqueio ou atraso.',
    'Aplique limite de requisições por IP e por conta, com bloqueio temporário.'),
  c('AUTH-03', AUTH, 'medium', 'A07', 308, 'Segundo fator para contas privilegiadas',
    'Uma senha vazada basta para assumir uma conta administrativa.',
    'Tente entrar como administrador apenas com a senha.',
    'Exija MFA (TOTP ou chave de segurança) para administradores.'),
  c('AUTH-04', AUTH, 'medium', 'A07', 521, 'Política de senhas adequada',
    'Senhas curtas ou comuns são quebradas rapidamente.',
    'Tente cadastrar "123456" ou o próprio e-mail como senha.',
    'Exija comprimento mínimo (12+) e recuse senhas comuns ou vazadas.'),
  c('AUTH-05', AUTH, 'high', 'A07', 613, 'Sessões expiram e são invalidadas no logout',
    'Um token roubado continua válido por tempo indefinido.',
    'Copie o token, faça logout e tente reutilizá-lo.',
    'Defina expiração curta e revogue a sessão no servidor ao sair.'),
  c('AUTH-06', AUTH, 'high', 'A07', 1004, 'Cookies de sessão com HttpOnly, Secure e SameSite',
    'Scripts injetados ou conexões sem TLS podem capturar a sessão.',
    'Veja os atributos do cookie nas ferramentas do navegador.',
    'Marque o cookie de sessão como HttpOnly, Secure e SameSite=Lax ou Strict.'),

  c('AUTHZ-01', AUTHZ, 'critical', 'A01', 862, 'Autorização verificada no servidor em todas as rotas protegidas',
    'Funções restritas podem ser chamadas diretamente, ignorando a interface.',
    'Chame rotas protegidas sem token e com um usuário comum.',
    'Centralize a verificação em middleware ou guard, negando por padrão.'),
  c('AUTHZ-02', AUTHZ, 'critical', 'A01', 639, 'Acesso a objetos restrito ao dono (anti-IDOR)',
    'Trocar um identificador na URL expõe dados de outros usuários.',
    'Com o usuário B, requisite um recurso criado pelo usuário A.',
    'Filtre toda consulta pelo dono ou pela permissão do usuário autenticado.'),
  c('AUTHZ-03', AUTHZ, 'high', 'A01', 285, 'Papéis com privilégio mínimo',
    'Um usuário comum acumula permissões que não precisa.',
    'Liste os papéis e o que cada um consegue fazer.',
    'Defina papéis explícitos e conceda apenas o necessário.'),
  c('AUTHZ-04', AUTHZ, 'high', 'A01', 352, 'Proteção contra CSRF em operações que alteram estado',
    'Um site malicioso executa ações em nome do usuário logado.',
    'Envie a requisição a partir de outra origem, sem token anti-CSRF.',
    'Use token anti-CSRF, cookies SameSite e validação do cabeçalho Origin.'),

  c('INPUT-01', INPUT, 'high', 'A05', 20, 'Toda entrada é validada no servidor',
    'Dados malformados quebram regras de negócio ou abrem caminho para injeção.',
    'Envie tipos errados, campos extras e textos enormes direto para a API.',
    'Valide tipo, tamanho e formato com esquemas; rejeite campos desconhecidos.'),
  c('INPUT-02', INPUT, 'critical', 'A05', 89, 'Consultas parametrizadas (sem SQL Injection)',
    'Um atacante lê ou altera todo o banco de dados.',
    'Procure SQL montado por concatenação ou interpolação no código.',
    'Use consultas parametrizadas ou um ORM, inclusive em filtros e ordenação.'),
  c('INPUT-03', INPUT, 'high', 'A05', 79, 'Saída codificada conforme o contexto (sem XSS)',
    'Scripts injetados roubam sessões e agem como a vítima.',
    'Insira <script> ou atributos com eventos em campos exibidos a outros usuários.',
    'Use o escape automático do framework; evite innerHTML e sanitize HTML permitido.'),
  c('INPUT-04', INPUT, 'high', 'A06', 434, 'Upload de arquivos restrito e isolado',
    'Arquivos maliciosos podem ser executados no servidor ou servidos a usuários.',
    'Tente enviar executáveis, HTML ou SVG com script.',
    'Restrinja tipo e tamanho, renomeie e armazene fora da raiz web. Sem upload: marque N/A.'),
  c('INPUT-05', INPUT, 'high', 'A01', 918, 'Requisições feitas pelo servidor são restritas (anti-SSRF)',
    'O servidor vira ponte para a rede interna ou metadados da nuvem.',
    'Informe URLs como http://127.0.0.1 onde a aplicação busca conteúdo.',
    'Valide destino e IP resolvido, bloqueie redes internas e não siga redirecionamentos.'),
  c('INPUT-06', INPUT, 'medium', 'A08', 915, 'Proteção contra atribuição em massa',
    'O cliente altera campos internos, como "isAdmin".',
    'Envie campos extras em requisições de criação e edição.',
    'Aceite apenas os campos previstos em um DTO.'),

  c('SEC-01', SECRETS, 'critical', 'A07', 798, 'Nenhum segredo no código ou no histórico do Git',
    'Quem acessa o repositório obtém chaves e senhas de produção.',
    'Rode uma busca por segredos (ex.: gitleaks) em todo o histórico.',
    'Remova do código, troque os segredos expostos e adicione verificação no CI.'),
  c('SEC-02', SECRETS, 'high', 'A07', 522, 'Segredos em variáveis de ambiente ou cofre, com rotação',
    'Segredos fracos ou antigos permanecem exploráveis.',
    'Verifique onde ficam as chaves, sua força e quando foram trocadas.',
    'Use um cofre ou variáveis protegidas, valores aleatórios e plano de rotação.'),
  c('SEC-03', SECRETS, 'medium', 'A02', 250, 'Conta de banco de dados com privilégio mínimo',
    'Uma falha na aplicação compromete todo o servidor de banco.',
    'Consulte as permissões do usuário usado pela aplicação.',
    'Crie um usuário próprio, sem superusuário, com acesso só ao necessário.'),

  c('DATA-01', DATA, 'critical', 'A04', 319, 'Todo o tráfego usa TLS',
    'Credenciais e dados podem ser interceptados na rede.',
    'Acesse via http:// e observe se há redirecionamento para https://.',
    'Habilite HTTPS com certificado válido e redirecione todo o HTTP.'),
  c('DATA-02', DATA, 'high', 'A04', 311, 'Dados sensíveis cifrados em repouso',
    'Cópias do disco ou de backups expõem os dados.',
    'Verifique cifragem de disco, colunas sensíveis e backups.',
    'Cifre dados sensíveis e backups, mantendo as chaves separadas.'),
  c('DATA-03', DATA, 'medium', 'A01', 200, 'Respostas da API expõem apenas o necessário',
    'Campos internos ou pessoais vazam no JSON mesmo sem aparecer na tela.',
    'Compare o JSON das respostas com o que a interface mostra.',
    'Defina explicitamente os campos de saída de cada rota.'),
  c('DATA-04', DATA, 'medium', 'A06', 359, 'Coleta mínima e retenção definida de dados pessoais',
    'Dados desnecessários ampliam o impacto de um vazamento (LGPD).',
    'Liste os dados pessoais coletados, a finalidade e o prazo de guarda.',
    'Colete só o necessário, defina retenção e descarte.'),

  c('HDR-01', HEADERS, 'medium', 'A02', 693, 'Content-Security-Policy configurada',
    'Falhas de XSS são exploradas sem nenhuma barreira adicional.',
    'Use a verificação passiva desta ferramenta ou as ferramentas do navegador.',
    "Comece com default-src 'self' e libere apenas as origens necessárias."),
  c('HDR-02', HEADERS, 'medium', 'A02', 319, 'Strict-Transport-Security (HSTS) habilitado',
    'O navegador pode ser rebaixado para HTTP em redes hostis.',
    'Verifique o cabeçalho nas respostas HTTPS.',
    'Envie Strict-Transport-Security: max-age=31536000; includeSubDomains.'),
  c('HDR-03', HEADERS, 'low', 'A02', 1021, 'Proteção contra clickjacking e MIME sniffing',
    'A página pode ser embutida em sites maliciosos ou ter conteúdo reinterpretado.',
    'Verifique X-Frame-Options/frame-ancestors e X-Content-Type-Options.',
    "Envie X-Content-Type-Options: nosniff e frame-ancestors 'none'."),
  c('HDR-04', HEADERS, 'high', 'A02', 942, 'CORS restrito a origens confiáveis',
    'Outros sites leem respostas autenticadas da sua API.',
    'Envie um Origin arbitrário e veja se ele é aceito.',
    'Liste as origens permitidas; não reflita o Origin recebido.'),

  c('EXP-01', EXPOSURE, 'high', 'A02', 489, 'Endpoints administrativos e de debug não expostos',
    'Painéis, documentação interna e modo debug revelam dados e funções.',
    'Teste caminhos como /admin, /debug, /actuator e /api-docs.',
    'Desative em produção ou restrinja por rede e autenticação.'),
  c('EXP-02', EXPOSURE, 'critical', 'A02', 284, 'Apenas as portas necessárias estão acessíveis',
    'Bancos de dados e serviços internos ficam disponíveis para ataque direto.',
    'Em ambiente autorizado, enumere as portas (ex.: nmap) a partir de fora.',
    'Restrinja com firewall e redes privadas; publique somente o proxy web.'),
  c('EXP-03', EXPOSURE, 'medium', 'A06', 770, 'Limite de requisições e de tamanho de corpo',
    'A aplicação pode ser sobrecarregada ou abusada em massa.',
    'Envie muitas requisições seguidas e um corpo muito grande.',
    'Configure rate limiting e limites de payload no proxy ou na aplicação.'),
  c('EXP-04', EXPOSURE, 'critical', 'A07', 1392, 'Credenciais padrão removidas',
    'Serviços instalados com senha de fábrica são invadidos de imediato.',
    'Revise banco, painéis e contas de exemplo.',
    'Troque ou remova toda credencial padrão antes de publicar.'),

  c('ERR-01', ERRORS, 'medium', 'A10', 209, 'Mensagens de erro não revelam detalhes internos',
    'Stack traces e consultas ajudam o atacante a planejar o ataque.',
    'Provoque erros com entradas inválidas e leia as respostas.',
    'Responda com mensagens genéricas e registre o detalhe apenas no servidor.'),
  c('ERR-02', ERRORS, 'high', 'A10', 636, 'Falhas resultam em negação (fail closed)',
    'Um erro na verificação de segurança libera o acesso.',
    'Simule indisponibilidade do serviço de autenticação ou do banco.',
    'Trate exceções negando o acesso e desfazendo transações incompletas.'),
  c('LOG-01', ERRORS, 'medium', 'A09', 778, 'Eventos de segurança são registrados e monitorados',
    'Ataques passam despercebidos e não podem ser investigados.',
    'Faça logins errados e procure o registro correspondente.',
    'Registre autenticação, falhas de acesso e mudanças críticas, com alertas.'),
  c('LOG-02', ERRORS, 'high', 'A09', 532, 'Registros não contêm senhas, tokens ou dados sensíveis',
    'Os logs viram uma segunda fonte de vazamento.',
    'Pesquise nos logs por "password", "token" e dados pessoais.',
    'Mascare ou omita campos sensíveis antes de registrar.'),

  c('DEP-01', SUPPLY, 'high', 'A03', 1395, 'Dependências monitoradas e sem vulnerabilidades conhecidas',
    'Uma biblioteca vulnerável compromete a aplicação inteira.',
    'Rode npm audit, pip-audit ou equivalente.',
    'Atualize regularmente e falhe o CI em vulnerabilidades graves.'),
  c('DEP-02', SUPPLY, 'medium', 'A08', 494, 'Versões travadas e integridade verificada no build',
    'Um pacote adulterado entra no sistema sem ninguém notar.',
    'Verifique se há lockfile versionado e instalação reprodutível.',
    'Versione o lockfile e use instalação estrita (npm ci) no CI.'),
];

export const CONTROLS_BY_ID = new Map(CATALOG.map((control) => [control.id, control]));
