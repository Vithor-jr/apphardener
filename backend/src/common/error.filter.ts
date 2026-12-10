import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { Response } from 'express';

/** Respostas de erro sem stack trace nem detalhes internos (CWE-209). */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (error instanceof ThrottlerException) {
      res.status(429).json({ message: 'Muitas requisições. Aguarde um minuto e tente novamente.' });
      return;
    }
    if (error instanceof HttpException) {
      const body = error.getResponse();
      const message = typeof body === 'string' ? body : (body as any).message;
      res.status(error.getStatus()).json({ message });
      return;
    }
    // Erros do body-parser (JSON malformado, corpo grande demais).
    const status = (error as any)?.status;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      res.status(status).json({ message: 'Requisição inválida.' });
      return;
    }
    this.logger.error(error instanceof Error ? error.stack : String(error));
    res.status(500).json({ message: 'Erro interno. Tente novamente.' });
  }
}
