import { IncomingHttpHeaders } from 'node:http';
import { CONTROLS_BY_ID, Severity } from '../checklist/catalog';

export interface CheckResult {
  id: string;
  title: string;
  passed: boolean;
  severity: Severity;
  evidence: string;
  recommendation: string;
  controlId: string;
  category: string;
  owasp: string;
  cwe: string;
}

function check(
  id: string, controlId: string, severity: Severity, title: string,
  passed: boolean, evidence: string, recommendation: string,
): CheckResult {
  const control = CONTROLS_BY_ID.get(controlId)!;
  return {
    id, controlId, severity, title, passed, recommendation,
    evidence: evidence.slice(0, 200),
    category: control.category, owasp: control.owasp, cwe: control.cwe,
  };
}

/** Avalia apenas o que a resposta permite concluir; o resto não gera resultado. */
export function analyzeResponse(url: URL, status: number, headers: IncomingHttpHeaders): CheckResult[] {
  const get = (name: string) => {
    const value = headers[name];
    return Array.isArray(value) ? value.join(', ') : (value ?? '');
  };
  const show = (name: string) => (get(name) ? `${name}: ${get(name)}` : `Cabeçalho ${name} ausente`);
  const https = url.protocol === 'https:';
  const redirect = status >= 300 && status < 400;
  const results: CheckResult[] = [];

  const redirectsToHttps = redirect && get('location').startsWith('https://');
  results.push(
    check('transport', 'DATA-01', 'high', 'Conexão protegida por HTTPS', https || redirectsToHttps,
      https ? 'URL analisada usa HTTPS' : redirectsToHttps ? 'HTTP redireciona para HTTPS' : `HTTP respondeu ${status} sem redirecionar para HTTPS`,
      'Sirva a aplicação por HTTPS e redirecione todo acesso HTTP.'),
  );

  if (https) {
    const maxAge = Number(/max-age="?(\d+)/i.exec(get('strict-transport-security'))?.[1] ?? 0);
    results.push(
      check('hsts', 'HDR-02', 'medium', 'Strict-Transport-Security', maxAge >= 15552000, show('strict-transport-security'),
        'Envie Strict-Transport-Security: max-age=31536000; includeSubDomains.'),
    );
  }

  // Em um redirecionamento, os headers de página são os do destino, não deste.
  if (!redirect) {
    const csp = get('content-security-policy');
    const scriptPolicy = /(?:^|;)\s*script-src\s+([^;]+)/i.exec(csp)?.[1] ?? /(?:^|;)\s*default-src\s+([^;]+)/i.exec(csp)?.[1] ?? '';
    const strong = !!scriptPolicy && !/'unsafe-inline'|'unsafe-eval'|(^|\s)\*(\s|$)/.test(scriptPolicy);
    results.push(
      check('csp', 'HDR-01', 'medium', 'Content-Security-Policy restritiva', strong, show('content-security-policy'),
        "Defina default-src 'self' e evite 'unsafe-inline', 'unsafe-eval' e '*' para scripts."),
      check('nosniff', 'HDR-03', 'low', 'X-Content-Type-Options', get('x-content-type-options').toLowerCase().includes('nosniff'),
        show('x-content-type-options'), 'Envie X-Content-Type-Options: nosniff.'),
      check('frame', 'HDR-03', 'medium', 'Proteção contra clickjacking',
        /frame-ancestors/i.test(csp) || /^(deny|sameorigin)$/i.test(get('x-frame-options').trim()),
        get('x-frame-options') ? show('x-frame-options') : 'Sem X-Frame-Options nem frame-ancestors',
        "Use frame-ancestors 'none' na CSP ou X-Frame-Options: DENY."),
      check('referrer', 'DATA-03', 'low', 'Referrer-Policy',
        !!get('referrer-policy') && !/unsafe-url/i.test(get('referrer-policy')), show('referrer-policy'),
        'Envie Referrer-Policy: strict-origin-when-cross-origin ou no-referrer.'),
      check('permissions', 'HDR-03', 'low', 'Permissions-Policy', !!get('permissions-policy'), show('permissions-policy'),
        'Desative recursos não usados, ex.: Permissions-Policy: camera=(), microphone=(), geolocation=().'),
    );
  }

  const banner = [get('server'), get('x-powered-by')].filter(Boolean).join(' | ');
  results.push(
    check('banner', 'ERR-01', 'low', 'Servidor não divulga tecnologia e versão', !get('x-powered-by') && !/\d+\.\d+/.test(get('server')),
      banner || 'Nenhuma versão divulgada', 'Remova X-Powered-By e oculte a versão no cabeçalho Server.'),
  );

  const cookies = headers['set-cookie'] ?? [];
  if (cookies.length) {
    // Registra somente o nome do cookie e os atributos ausentes, nunca o valor.
    const problems = cookies.flatMap((cookie) => {
      const [pair, ...attrs] = cookie.split(';');
      const flags = attrs.map((a) => a.trim().toLowerCase());
      const missing = [
        !flags.includes('httponly') && 'HttpOnly',
        !flags.includes('secure') && 'Secure',
        !flags.some((f) => f.startsWith('samesite=')) && 'SameSite',
      ].filter(Boolean);
      return missing.length ? [`${pair.split('=')[0].trim()} sem ${missing.join(', ')}`] : [];
    });
    results.push(
      check('cookies', 'AUTH-06', 'high', 'Atributos de segurança dos cookies', !problems.length,
        problems.join('; ') || 'Cookies com HttpOnly, Secure e SameSite',
        'Defina HttpOnly, Secure e SameSite nos cookies, especialmente o de sessão.'),
    );
  }

  const acao = get('access-control-allow-origin');
  if (acao) {
    results.push(
      check('cors', 'HDR-04', 'medium', 'CORS não liberado para qualquer origem', acao !== '*' && acao !== 'null',
        show('access-control-allow-origin'), 'Restrinja Access-Control-Allow-Origin às origens confiáveis.'),
    );
  }
  return results;
}
