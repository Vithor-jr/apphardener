import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assessComponent } from '../../src/applications/surface';
import { CATALOG } from '../../src/checklist/catalog';
import { loadConfig } from '../../src/config';
import { computePosture, priorityOf } from '../../src/findings/scoring';
import { escapeHtml, escapeMarkdown } from '../../src/report/report';
import { analyzeResponse } from '../../src/scanner/analyze-headers';
import { isAddressAllowed, resolveSafeTarget } from '../../src/scanner/ssrf-guard';

describe('proteção contra SSRF', () => {
  const internal = ['127.0.0.1', '10.0.0.5', '172.16.1.1', '192.168.0.1', '169.254.169.254', '0.0.0.0',
    '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '100.64.0.1', '224.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::'];
  it('bloqueia endereços internos e reservados', () => {
    for (const ip of internal) assert.equal(isAddressAllowed(ip, false), false, ip);
    assert.equal(isAddressAllowed('93.184.216.34', false), true);
  });
  it('modo laboratório libera rede privada, mas nunca metadados de nuvem', () => {
    assert.equal(isAddressAllowed('127.0.0.1', true), true);
    assert.equal(isAddressAllowed('169.254.169.254', true), false);
    assert.equal(isAddressAllowed('::ffff:169.254.169.254', true), false);
  });
  it('recusa esquemas, credenciais, portas e representações alternativas', async () => {
    for (const url of ['file:///etc/passwd', 'ftp://example.com', 'http://user:x@example.com', 'http://example.com:22',
      'http://127.0.0.1', 'http://2130706433', 'http://0x7f.1', 'http://[::1]/', 'não é url']) {
      await assert.rejects(resolveSafeTarget(url, false), url);
    }
  });
  it('bloqueia nome que resolve para qualquer IP interno', async () => {
    const resolver = async () => [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.1', family: 4 }];
    await assert.rejects(resolveSafeTarget('http://exemplo.test', false, resolver), /bloqueado/);
  });
  it('devolve o endereço validado para fixar a conexão', async () => {
    const resolver = async () => [{ address: '93.184.216.34', family: 4 }];
    const target = await resolveSafeTarget('https://exemplo.test/x', false, resolver);
    assert.equal(target.address, '93.184.216.34');
  });
});

describe('análise de cabeçalhos', () => {
  const failed = (url: string, status: number, headers: Record<string, any>) =>
    analyzeResponse(new URL(url), status, headers).filter((r) => !r.passed).map((r) => r.id).sort();

  it('aprova uma resposta bem configurada', () => {
    assert.deepEqual(failed('https://a.test', 200, {
      'strict-transport-security': 'max-age=31536000',
      'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=()',
      'set-cookie': ['s=1; HttpOnly; Secure; SameSite=Strict'],
    }), []);
  });
  it('aponta problemas e não guarda o valor do cookie', () => {
    const results = analyzeResponse(new URL('http://a.test'), 200, {
      'x-powered-by': 'Express', 'set-cookie': ['session=SEGREDO123'], 'access-control-allow-origin': '*',
    });
    assert.deepEqual(results.filter((r) => !r.passed).map((r) => r.id).sort(),
      ['banner', 'cookies', 'cors', 'csp', 'frame', 'nosniff', 'permissions', 'referrer', 'transport']);
    assert.ok(!JSON.stringify(results).includes('SEGREDO123'));
  });
  it('não julga cabeçalhos de página em um redirecionamento', () => {
    assert.deepEqual(failed('http://a.test', 301, { location: 'https://a.test/' }), []);
  });
});

describe('pontuação e prioridade', () => {
  it('pondera por severidade e ignora "não se aplica"', () => {
    const [critical, high] = CATALOG; // AUTH-01 (crítica) e AUTH-02 (alta)
    const posture = computePosture([critical, high], new Map([[critical.id, 'implemented'], [high.id, 'missing']]));
    assert.equal(posture.score, 62); // 8 / (8 + 5)
    assert.equal(computePosture([critical], new Map([[critical.id, 'na']])).score, null);
    assert.equal(computePosture([critical], new Map()).coverage, 0);
  });
  it('a mesma severidade pesa mais em aplicação pública com dados sensíveis', () => {
    assert.equal(priorityOf('high', { exposure: 'public', data_sensitivity: 'high' }).priority, 'P1');
    assert.equal(priorityOf('high', { exposure: 'restricted', data_sensitivity: 'low' }).priority, 'P4');
  });
  it('todos os controles têm identificador único', () => {
    assert.equal(new Set(CATALOG.map((c) => c.id)).size, CATALOG.length);
  });
});

describe('superfície de ataque', () => {
  const base = { id: '1', name: 'x', internet_exposed: true, requires_auth: true, sensitive: false };
  it('classifica banco de dados exposto como crítico', () => {
    assert.equal(assessComponent({ ...base, type: 'service', address: '5432/tcp' })?.severity, 'critical');
    assert.equal(assessComponent({ ...base, type: 'service', address: 'db.local:6379' })?.severity, 'critical');
  });
  it('não gera achado para página pública comum ou serviço interno', () => {
    assert.equal(assessComponent({ ...base, type: 'endpoint', address: '/', requires_auth: false }), null);
    assert.equal(assessComponent({ ...base, type: 'service', address: '5432', internet_exposed: false }), null);
  });
});

describe('saída e configuração', () => {
  it('escapa HTML e Markdown', () => {
    assert.ok(!escapeHtml('<img src=x onerror=alert(1)>').includes('<'));
    assert.equal(escapeMarkdown('<b>[x](javascript:1)</b>\n# y'), '&lt;b&gt;\\[x\\]\\(javascript:1\\)&lt;/b&gt; \\# y');
  });
  it('recusa segredo JWT ausente, curto ou de exemplo', () => {
    for (const JWT_SECRET of [undefined, 'curto', 'troque-este-valor-por-um-segredo-aleatorio']) {
      assert.throws(() => loadConfig({ DATABASE_URL: 'postgres://x', JWT_SECRET }));
    }
  });
});
