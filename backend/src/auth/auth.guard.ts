import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { CONFIG, Config } from '../config';
import { Database } from '../db/database';

export const SESSION_COOKIE = 'ah_session';
export const PUBLIC_ROUTE = 'publicRoute';
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  csrf: string;
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): SessionUser => ctx.switchToHttp().getRequest().user,
);

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Guard global ("negar por padrão"): toda rota exige sessão, salvo @Public().
 * Em métodos que alteram estado, valida também a origem e o token anti-CSRF.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly db: Database,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request & { user?: SessionUser }>();
    const unsafe = !SAFE_METHODS.has(req.method);

    const origin = req.headers.origin;
    if (unsafe && origin && !this.config.appOrigins.includes(origin)) {
      throw new ForbiddenException('Origem não permitida.');
    }
    if (unsafe && req.headers['sec-fetch-site'] === 'cross-site') {
      throw new ForbiddenException('Origem não permitida.');
    }

    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()])) {
      return true;
    }

    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) throw new UnauthorizedException('Sessão ausente.');
    let payload: { sub: string; ver: number; csrf: string };
    try {
      payload = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }
    const [user] = await this.db.query('SELECT id, name, email, token_version FROM users WHERE id = $1', [payload.sub]);
    if (!user || user.token_version !== payload.ver) throw new UnauthorizedException('Sessão encerrada.');

    if (unsafe) {
      const header = req.headers['x-csrf-token'];
      if (typeof header !== 'string' || !sameSecret(header, payload.csrf)) {
        throw new ForbiddenException('Token CSRF inválido.');
      }
    }

    req.user = { id: user.id, name: user.name, email: user.email, csrf: payload.csrf };
    return true;
  }
}
