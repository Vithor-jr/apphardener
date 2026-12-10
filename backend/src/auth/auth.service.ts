import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { Audit } from '../common/audit';
import { Database } from '../db/database';

export const MAX_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
const HASH_OPTIONS = { type: argon2.argon2id as 2, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const COMMON_PASSWORDS = new Set(['123456789012', 'password1234', 'senha1234567', 'qwertyuiop12', '111111111111']);

@Injectable()
export class AuthService {
  /** Hash usado quando o e-mail não existe, para o tempo de resposta não revelar isso. */
  private readonly dummyHash = argon2.hash(randomBytes(16).toString('hex'), HASH_OPTIONS);

  constructor(
    private readonly db: Database,
    private readonly jwt: JwtService,
    private readonly audit: Audit,
  ) {}

  async register(name: string, email: string, password: string, ip: string) {
    const lower = password.toLowerCase();
    const local = email.split('@')[0].toLowerCase();
    if (COMMON_PASSWORDS.has(lower) || (local.length >= 4 && lower.includes(local)) || new Set(password).size < 5) {
      throw new BadRequestException('Senha previsível. Use uma frase-senha que não contenha seu e-mail.');
    }
    const hash = await argon2.hash(password, HASH_OPTIONS);
    const [user] = await this.db.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3)
       ON CONFLICT (email) DO NOTHING RETURNING id, name, email, token_version`,
      [name, email.toLowerCase(), hash],
    );
    if (!user) throw new BadRequestException('Não foi possível concluir o cadastro com esses dados.');
    await this.audit.record('user.registered', user.id, ip);
    return this.issueSession(user);
  }

  async login(email: string, password: string, ip: string) {
    const invalid = () => new UnauthorizedException('E-mail ou senha inválidos, ou conta temporariamente bloqueada.');
    const [user] = await this.db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (!user) {
      await argon2.verify(await this.dummyHash, password);
      await this.audit.record('login.failed', null, ip, 'conta inexistente');
      throw invalid();
    }
    const ok = await argon2.verify(user.password_hash, password);
    if (user.locked_until && user.locked_until > new Date()) {
      await this.audit.record('login.blocked', user.id, ip);
      throw invalid();
    }
    if (!ok) {
      // Atualização atômica: tentativas paralelas não escapam da contagem.
      await this.db.query(
        `UPDATE users SET
           failed_attempts = CASE WHEN failed_attempts + 1 >= $2 THEN 0 ELSE failed_attempts + 1 END,
           locked_until    = CASE WHEN failed_attempts + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END
         WHERE id = $1`,
        [user.id, MAX_ATTEMPTS, LOCK_MINUTES],
      );
      await this.audit.record('login.failed', user.id, ip);
      throw invalid();
    }
    await this.db.query('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = $1', [user.id]);
    await this.audit.record('login.success', user.id, ip);
    return this.issueSession(user);
  }

  /** Incrementar token_version invalida no servidor todos os tokens já emitidos. */
  async logout(userId: string, ip: string) {
    await this.db.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [userId]);
    await this.audit.record('logout', userId, ip);
  }

  private async issueSession(user: { id: string; name: string; email: string; token_version: number }) {
    const csrf = randomBytes(24).toString('base64url');
    const token = await this.jwt.signAsync({ sub: user.id, ver: user.token_version, csrf });
    return { token, user: { name: user.name, email: user.email }, csrfToken: csrf };
  }
}
