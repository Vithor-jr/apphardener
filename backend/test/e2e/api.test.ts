import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer, Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { Pool } from 'pg';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';

const DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://apphardener:apphardener@localhost:5432/apphardener_test';
const ORIGIN = 'http://localhost:3000';

let app: Awaited<ReturnType<typeof createApp>>;
let base: string;
let target: Server;
let targetUrl: string;
let secureTarget = false;

class Client {
  cookie = '';
  csrf = '';
  async call(method: string, path: string, body?: unknown, extra: Record<string, string> = {}) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
        ...(this.csrf ? { 'X-CSRF-Token': this.csrf } : {}),
        ...extra,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    const json = res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null;
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    if (json?.csrfToken) this.csrf = json.csrfToken;
    return { status: res.status, json, text, headers: res.headers };
  }
}

const appBody = {
  name: 'Portal <script>alert(1)</script>', description: '', url: '', stack: 'NestJS',
  environment: 'production', exposure: 'public', dataSensitivity: 'high',
};
const alice = new Client();
const bob = new Client();
let appId: string;
const overview = async () => (await alice.call('GET', `/applications/${appId}`)).json;

before(async () => {
  const pool = new Pool({ connectionString: DATABASE_URL });
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await pool.end();

  target = createServer((_req, res) => {
    if (secureTarget) {
      res.writeHead(200, {
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=()',
      });
    } else {
      res.writeHead(200, { 'X-Powered-By': 'PHP/5.6', 'Set-Cookie': 'sid=abc' });
    }
    res.end('ok');
  });
  await new Promise<void>((r) => target.listen(8765, '127.0.0.1', r));
  targetUrl = 'http://127.0.0.1:8765/?token=nao-guardar';

  const config = loadConfig({
    DATABASE_URL, JWT_SECRET: randomBytes(32).toString('hex'), APP_ORIGIN: ORIGIN, ALLOW_PRIVATE_TARGETS: 'true',
  });
  app = await createApp(config, false);
  await app.listen(0, '127.0.0.1');
  base = `${(await app.getUrl()).replace('[::1]', '127.0.0.1')}/api`;
});

after(async () => {
  await app.close();
  target.close();
});

describe('autenticação', () => {
  it('nega por padrão e envia headers de segurança', async () => {
    const res = await new Client().call('GET', '/applications');
    assert.equal(res.status, 401);
    assert.match(res.headers.get('content-security-policy')!, /default-src 'self'/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
  });
  it('exige senha forte e recusa campos extras', async () => {
    const weak = await new Client().call('POST', '/auth/register', { name: 'Eva', email: 'eva@t.dev', password: '123456' });
    assert.equal(weak.status, 400);
    const mass = await new Client().call('POST', '/auth/register', {
      name: 'Eva', email: 'eva@t.dev', password: 'frase-longa-de-teste-9', isAdmin: true,
    });
    assert.equal(mass.status, 400);
  });
  it('cadastra com cookie HttpOnly e SameSite=Strict, sem expor o token no corpo', async () => {
    const res = await alice.call('POST', '/auth/register', { name: 'Alice', email: 'alice@t.dev', password: 'cavalo-bateria-grampo' });
    assert.equal(res.status, 201);
    assert.match(res.headers.get('set-cookie')!, /HttpOnly/);
    assert.match(res.headers.get('set-cookie')!, /SameSite=Strict/);
    assert.equal(res.json.token, undefined);
    await bob.call('POST', '/auth/register', { name: 'Bob', email: 'bob@t.dev', password: 'outra-frase-bem-longa' });
  });
  it('bloqueia a conta após 5 senhas erradas', async () => {
    await new Client().call('POST', '/auth/register', { name: 'Carol', email: 'carol@t.dev', password: 'frase-secreta-comprida' });
    for (let i = 0; i < 5; i++) {
      assert.equal((await new Client().call('POST', '/auth/login', { email: 'carol@t.dev', password: 'errada' })).status, 401);
    }
    const right = await new Client().call('POST', '/auth/login', { email: 'carol@t.dev', password: 'frase-secreta-comprida' });
    assert.equal(right.status, 401);
  });
});

describe('CSRF e validação', () => {
  it('exige token CSRF e origem confiável', async () => {
    const noToken = new Client();
    noToken.cookie = alice.cookie;
    assert.equal((await noToken.call('POST', '/applications', appBody)).status, 403);
    assert.equal((await alice.call('POST', '/applications', appBody, { Origin: 'https://malicioso.test' })).status, 403);
  });
  it('valida o corpo e não vaza detalhes em erros', async () => {
    assert.equal((await alice.call('POST', '/applications', { ...appBody, url: 'javascript:alert(1)' })).status, 400);
    assert.equal((await alice.call('POST', '/applications', { ...appBody, owner_id: 'x' })).status, 400);
    const broken = await alice.call('POST', '/applications', '{"name":');
    assert.equal(broken.status, 400);
    assert.ok(!/at |node_modules|SyntaxError/.test(broken.text));
    assert.equal((await alice.call('GET', "/applications/1' OR '1'='1")).status, 400);
    assert.equal((await alice.call('POST', '/applications', { ...appBody, description: 'a'.repeat(60_000) })).status, 413);
  });
});

describe('fluxo de diagnóstico', () => {
  it('cadastra a aplicação', async () => {
    const res = await alice.call('POST', '/applications', appBody);
    assert.equal(res.status, 201);
    appId = res.json.id;
  });
  it('impede que outro usuário acesse ou altere (IDOR)', async () => {
    for (const [method, path, body] of [
      ['GET', `/applications/${appId}`], ['PUT', `/applications/${appId}`, appBody], ['DELETE', `/applications/${appId}`],
      ['GET', `/applications/${appId}/report`], ['PUT', `/applications/${appId}/answers/AUTH-01`, { status: 'missing', note: '' }],
      ['POST', `/applications/${appId}/scan`, { url: targetUrl, authorized: true }],
    ] as const) {
      assert.equal((await bob.call(method, path, body)).status, 404, `${method} ${path}`);
    }
    assert.deepEqual((await bob.call('GET', '/applications')).json, []);
  });
  it('gera, resolve e reabre achados a partir do checklist', async () => {
    const answer = (status: string) => alice.call('PUT', `/applications/${appId}/answers/AUTHZ-02`, { status, note: '' });
    assert.equal((await answer('missing')).status, 204);
    let data = await overview();
    assert.equal(data.findings.length, 1);
    assert.equal(data.findings[0].priority, 'P1');
    assert.equal(data.posture.score, 0);
    await answer('implemented');
    assert.equal((await overview()).findings[0].status, 'resolved');
    await answer('partial');
    data = await overview();
    assert.equal(data.findings.length, 1);
    assert.equal(data.findings[0].status, 'open');
    assert.equal(data.findings[0].severity, 'high');
  });
  it('exige justificativa para aceitar risco e sincroniza o checklist ao resolver', async () => {
    const id = (await overview()).findings[0].id;
    const set = (status: string, note = '') => alice.call('PUT', `/applications/${appId}/findings/${id}`, { status, note });
    assert.equal((await set('accepted')).status, 400);
    assert.equal((await set('resolved', 'Filtro por dono aplicado.')).status, 204);
    const data = await overview();
    assert.equal(data.answers['AUTHZ-02'].status, 'implemented');
    assert.equal(data.posture.score, 100);
    assert.ok(data.history.length >= 1);
  });
  it('inventário de superfície gera e encerra achados', async () => {
    await alice.call('POST', `/applications/${appId}/components`, {
      type: 'service', name: 'Banco', address: '5432/tcp', internetExposed: true, requiresAuth: true, sensitive: true,
    });
    let data = await overview();
    assert.ok(data.findings.some((f: any) => f.source === 'surface' && f.severity === 'critical'));
    await alice.call('DELETE', `/applications/${appId}/components/${data.components[0].id}`);
    data = await overview();
    assert.equal(data.findings.find((f: any) => f.source === 'surface').status, 'resolved');
  });
  it('verificação passiva exige autorização, bloqueia metadados e acompanha a correção', async () => {
    const scan = (url: string, authorized = true) => alice.call('POST', `/applications/${appId}/scan`, { url, authorized });
    assert.equal((await scan(targetUrl, false)).status, 400);
    assert.equal((await scan('http://169.254.169.254/latest/meta-data')).status, 400);
    const first = await scan(targetUrl);
    assert.equal(first.status, 200);
    assert.ok(!first.json.url.includes('nao-guardar'));
    const open = () => overview().then((d) => d.findings.filter((f: any) => f.source === 'scan' && f.status === 'open').length);
    assert.ok((await open()) >= 5);
    secureTarget = true;
    await scan(targetUrl);
    // Continuam abertos os que a nova resposta não permite reavaliar (cookies) e o HTTP sem TLS.
    assert.equal(await open(), 2);
  });
  it('exporta relatório com a entrada do usuário escapada', async () => {
    const html = await alice.call('GET', `/applications/${appId}/report`);
    assert.equal(html.status, 200);
    assert.match(html.headers.get('content-disposition')!, /attachment/);
    assert.ok(!html.text.includes('<script>alert'));
    const md = await alice.call('GET', `/applications/${appId}/report?format=md`);
    assert.ok(md.text.includes('Plano de hardening'));
    assert.ok(!md.text.includes('<script>'));
  });
  it('logout invalida o token no servidor', async () => {
    const stolen = new Client();
    stolen.cookie = alice.cookie;
    assert.equal((await alice.call('POST', '/auth/logout')).status, 204);
    assert.equal((await stolen.call('GET', '/auth/me')).status, 401);
  });
});
