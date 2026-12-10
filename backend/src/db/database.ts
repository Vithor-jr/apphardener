import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool, PoolClient, QueryResultRow } from 'pg';
import { CONFIG, Config } from '../config';

export type Queryable = Pick<PoolClient, 'query'>;

/**
 * Acesso ao PostgreSQL. Regra do projeto: valores vindos do usuário só entram
 * como parâmetros ($1, $2...), nunca concatenados no SQL.
 */
@Injectable()
export class Database implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;

  constructor(@Inject(CONFIG) config: Config) {
    this.pool = new Pool({ connectionString: config.databaseUrl });
  }

  async onModuleInit() {
    await this.pool.query(readFileSync(join(__dirname, 'schema.sql'), 'utf8'));
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  /** Para funções que aceitam tanto o pool quanto uma transação. */
  get reader(): Queryable {
    return this.pool;
  }

  async query<T extends QueryResultRow = any>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.pool.query<T>(sql, params)).rows;
  }

  async transaction<T>(work: (tx: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
