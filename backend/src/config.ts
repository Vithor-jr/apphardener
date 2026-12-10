export interface Config {
  databaseUrl: string;
  jwtSecret: string;
  port: number;
  host: string;
  appOrigins: string[];
  cookieSecure: boolean;
  allowPrivateTargets: boolean;
}

export const CONFIG = Symbol('CONFIG');

/** Falha cedo: a API não sobe sem segredo forte nem com configuração incompleta. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl = env.DATABASE_URL;
  const jwtSecret = env.JWT_SECRET;
  if (!databaseUrl) throw new Error('DATABASE_URL não definida (veja .env.example).');
  if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith('troque')) {
    throw new Error('JWT_SECRET ausente ou fraco: gere um valor aleatório com 32+ caracteres.');
  }
  const port = Number(env.PORT ?? 3000);
  return {
    databaseUrl,
    jwtSecret,
    port,
    host: env.HOST ?? '127.0.0.1',
    appOrigins: (env.APP_ORIGIN ?? `http://localhost:${port},http://127.0.0.1:${port}`)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    cookieSecure: env.COOKIE_SECURE === 'true',
    allowPrivateTargets: env.ALLOW_PRIVATE_TARGETS === 'true',
  };
}
