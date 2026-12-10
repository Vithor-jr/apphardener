/** Cria dados de demonstração. A senha é aleatória: não há credencial padrão. */
import { randomBytes } from 'node:crypto';
import { createApp } from './app';
import { ApplicationsService } from './applications/applications.service';
import { AuthService } from './auth/auth.service';
import { loadConfig } from './config';
import { Database } from './db/database';

async function main() {
  const app = await createApp(loadConfig(), false);
  await app.init();
  const db = app.get(Database);
  const apps = app.get(ApplicationsService);
  const email = 'demo@apphardener.local';
  await db.query('DELETE FROM users WHERE email=$1', [email]);
  const password = `Ah9-${randomBytes(12).toString('base64url')}`;
  await app.get(AuthService).register('Equipe Demo', email, password, 'seed');
  const [{ id: userId }] = await db.query('SELECT id FROM users WHERE email=$1', [email]);

  const { id } = await apps.create(userId, {
    name: 'Portal Acadêmico (exemplo)',
    description: 'Aplicação fictícia para demonstração.',
    url: 'http://localhost:8081',
    stack: 'React, Node.js, PostgreSQL',
    environment: 'staging',
    exposure: 'public',
    dataSensitivity: 'medium',
  }, 'seed');

  const answers = {
    'AUTH-01': 'implemented', 'AUTH-02': 'missing', 'AUTH-05': 'partial', 'AUTHZ-01': 'implemented',
    'AUTHZ-02': 'missing', 'INPUT-01': 'partial', 'INPUT-02': 'implemented', 'INPUT-03': 'implemented',
    'INPUT-04': 'na', 'SEC-01': 'missing', 'DATA-01': 'partial', 'HDR-01': 'missing', 'ERR-01': 'partial',
    'LOG-01': 'missing', 'DEP-01': 'implemented',
  } as const;
  for (const [control, status] of Object.entries(answers)) {
    await apps.answer(userId, id, control, { status, note: '' });
  }
  await apps.addComponent(userId, id, {
    type: 'endpoint', name: 'Painel administrativo', address: '/admin', internetExposed: true, requiresAuth: false, sensitive: true,
  });
  await apps.addComponent(userId, id, {
    type: 'service', name: 'Banco de dados', address: '5432/tcp', internetExposed: false, requiresAuth: true, sensitive: true,
  });

  console.log(`\nDados de demonstração criados.\n  E-mail: ${email}\n  Senha:  ${password}\n`);
  await app.close();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
