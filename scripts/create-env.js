// Cria o .env local com segredos aleatórios. Não sobrescreve um arquivo existente.
const { existsSync, writeFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { join } = require('node:path');

const file = join(__dirname, '..', '.env');
if (existsSync(file)) {
  console.log('.env já existe; mantido.');
  process.exit(0);
}
const dbPassword = randomBytes(18).toString('hex');
writeFileSync(
  file,
  [
    `POSTGRES_PASSWORD=${dbPassword}`,
    `DATABASE_URL=postgres://apphardener:${dbPassword}@localhost:5433/apphardener`,
    `JWT_SECRET=${randomBytes(48).toString('hex')}`,
    'PORT=3000',
    '# Origens aceitas pela API. 5173 é o servidor de desenvolvimento (npm run dev); remova em produção.',
    'APP_ORIGIN=http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173',
    '# Use true apenas em laboratório, para analisar alvos em localhost/rede privada.',
    'ALLOW_PRIVATE_TARGETS=false',
    '# Use true quando a aplicação for servida por HTTPS.',
    'COOKIE_SECURE=false',
    '',
  ].join('\n'),
  { mode: 0o600 },
);
console.log('.env criado com segredos aleatórios.');
