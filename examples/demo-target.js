// Alvo de demonstração para a verificação HTTP. Escuta somente em 127.0.0.1.
//   npm run demo-target                -> versão mal configurada
//   npm run demo-target -- --hardened  -> versão corrigida
const { createServer } = require('node:http');
const hardened = process.argv.includes('--hardened');

createServer((_req, res) => {
  const headers = hardened
    ? {
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        'Set-Cookie': 'session=demo; HttpOnly; Secure; SameSite=Strict',
        'Access-Control-Allow-Origin': 'https://portal.example',
      }
    : {
        Server: 'Apache/2.4.1',
        'X-Powered-By': 'PHP/5.6',
        'Access-Control-Allow-Origin': '*',
        'Set-Cookie': 'session=demo',
      };
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
  res.end('Alvo de demonstração do AppHardener\n');
}).listen(8081, '127.0.0.1', () => console.log(`Alvo ${hardened ? 'corrigido' : 'vulnerável'} em http://localhost:8081`));
