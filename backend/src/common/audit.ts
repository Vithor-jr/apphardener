import { Injectable, Logger } from '@nestjs/common';
import { Database } from '../db/database';

/** Trilha de auditoria dos eventos de segurança. Nunca registra senhas ou tokens. */
@Injectable()
export class Audit {
  private readonly logger = new Logger('Audit');

  constructor(private readonly db: Database) {}

  async record(event: string, userId: string | null, ip = '', detail = '') {
    const clean = detail.replace(/[\r\n]+/g, ' ').slice(0, 300);
    this.logger.log(`${event} user=${userId ?? '-'} ip=${ip} ${clean}`);
    await this.db.query('INSERT INTO audit_log (user_id, event, ip, detail) VALUES ($1,$2,$3,$4)', [
      userId,
      event,
      ip,
      clean,
    ]);
  }
}
