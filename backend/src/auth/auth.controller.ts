import { Body, Controller, Get, HttpCode, Inject, Ip, Post, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { Response } from 'express';
import { CONFIG, Config } from '../config';
import { trim } from '../common/transforms';
import { CurrentUser, Public, SESSION_COOKIE, SessionUser } from './auth.guard';
import { AuthService } from './auth.service';

class LoginDto {
  @Transform(trim) @IsEmail() @MaxLength(254)
  email: string;

  // Limite superior evita negação de serviço ao calcular o hash.
  @IsString() @Length(1, 128)
  password: string;
}

class RegisterDto extends LoginDto {
  @Transform(trim) @IsString() @Length(2, 80)
  name: string;

  @IsString() @Length(12, 128, { message: 'A senha deve ter entre 12 e 128 caracteres.' })
  declare password: string;
}

const AUTH_LIMIT = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Public() @Throttle(AUTH_LIMIT) @Post('register')
  async register(@Body() dto: RegisterDto, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    return this.startSession(res, await this.auth.register(dto.name, dto.email, dto.password, ip));
  }

  @Public() @Throttle(AUTH_LIMIT) @Post('login') @HttpCode(200)
  async login(@Body() dto: LoginDto, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    return this.startSession(res, await this.auth.login(dto.email, dto.password, ip));
  }

  @Get('me')
  me(@CurrentUser() user: SessionUser) {
    return { user: { name: user.name, email: user.email }, csrfToken: user.csrf };
  }

  @Post('logout') @HttpCode(204)
  async logout(@CurrentUser() user: SessionUser, @Ip() ip: string, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(user.id, ip);
    res.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  private cookieOptions() {
    return { httpOnly: true, sameSite: 'strict' as const, secure: this.config.cookieSecure, path: '/api' };
  }

  private startSession(res: Response, session: Awaited<ReturnType<AuthService['login']>>) {
    const { token, ...body } = session;
    res.cookie(SESSION_COOKIE, token, { ...this.cookieOptions(), maxAge: 60 * 60 * 1000 });
    return body;
  }
}
