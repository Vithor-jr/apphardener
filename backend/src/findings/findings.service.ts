import { Injectable, NotFoundException } from '@nestjs/common';
import { Control, CONTROLS_BY_ID, CATALOG, Severity } from '../checklist/catalog';
import { Database, Queryable } from '../db/database';
import { AnswerStatus, computePosture, Context, FindingStatus, priorityOf } from './scoring';

export interface DetectedIssue {
  source: 'checklist' | 'scan' | 'surface';
  key: string;
  title: string;
  description: string;
  category: string;
  severity: Severity;
  recommendation: string;
  owasp?: string;
  cwe?: string;
}

@Injectable()
export class FindingsService {
  constructor(private readonly db: Database) {}

  private async event(tx: Queryable, id: string, from: string | null, to: string, note: string) {
    await tx.query('INSERT INTO finding_events (finding_id, from_status, to_status, note) VALUES ($1,$2,$3,$4)', [
      id, from, to, note,
    ]);
  }

  /** Cria o achado automático, ou atualiza o existente e o reabre se havia sido resolvido. */
  async report(tx: Queryable, appId: string, issue: DetectedIssue) {
    const { rows } = await tx.query('SELECT id, status FROM findings WHERE application_id=$1 AND source_key=$2 FOR UPDATE', [
      appId, issue.key,
    ]);
    const values = [issue.title, issue.description, issue.category, issue.severity, issue.recommendation, issue.owasp ?? '', issue.cwe ?? ''];
    if (!rows[0]) {
      const created = await tx.query(
        `INSERT INTO findings (application_id, source, source_key, title, description, category, severity, recommendation, owasp, cwe)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [appId, issue.source, issue.key, ...values],
      );
      await this.event(tx, created.rows[0].id, null, 'open', 'Achado detectado automaticamente.');
      return;
    }
    const { id, status } = rows[0];
    const next = status === 'resolved' ? 'open' : status;
    await tx.query(
      `UPDATE findings SET title=$2, description=$3, category=$4, severity=$5, recommendation=$6, owasp=$7, cwe=$8,
              status=$9, updated_at=now() WHERE id=$1`,
      [id, ...values, next],
    );
    if (next !== status) await this.event(tx, id, status, next, 'Problema detectado novamente.');
  }

  /** O controle passou a ser atendido: encerra o achado automático correspondente. */
  async clear(tx: Queryable, appId: string, key: string, note: string) {
    const { rows } = await tx.query(
      `SELECT id, status FROM findings WHERE application_id=$1 AND source_key=$2 AND status <> 'resolved' FOR UPDATE`,
      [appId, key],
    );
    if (!rows[0]) return;
    await tx.query(`UPDATE findings SET status='resolved', updated_at=now() WHERE id=$1`, [rows[0].id]);
    await this.event(tx, rows[0].id, rows[0].status, 'resolved', note);
  }

  async changeStatus(appId: string, findingId: string, status: FindingStatus, note: string) {
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.query('SELECT * FROM findings WHERE id=$1 AND application_id=$2 FOR UPDATE', [findingId, appId]);
      const finding = rows[0];
      if (!finding) throw new NotFoundException('Achado não encontrado.');
      await tx.query('UPDATE findings SET status=$2, updated_at=now() WHERE id=$1', [findingId, status]);
      await this.event(tx, findingId, finding.status, status, note);

      // Mantém o checklist coerente com a correção registrada.
      if (finding.source === 'checklist') {
        const controlId = finding.source_key.slice('checklist:'.length);
        const answer: AnswerStatus | null =
          status === 'resolved' ? 'implemented' : finding.status === 'resolved' ? 'missing' : null;
        if (answer && CONTROLS_BY_ID.has(controlId)) {
          await tx.query('UPDATE answers SET status=$3, updated_at=now() WHERE application_id=$1 AND control_id=$2', [
            appId, controlId, answer,
          ]);
        }
      }
      await this.snapshot(tx, appId);
    });
  }

  async list(appId: string, context: Context) {
    const rows = await this.db.query('SELECT * FROM findings WHERE application_id=$1', [appId]);
    const events = await this.db.query(
      `SELECT e.* FROM finding_events e JOIN findings f ON f.id = e.finding_id
       WHERE f.application_id=$1 ORDER BY e.id`,
      [appId],
    );
    const isActive = (s: string) => (s === 'open' || s === 'in_progress' ? 0 : 1);
    return rows
      .map((f) => ({
        id: f.id as string,
        source: f.source as string,
        title: f.title as string,
        description: f.description as string,
        category: f.category as string,
        severity: f.severity as Severity,
        recommendation: f.recommendation as string,
        status: f.status as FindingStatus,
        owasp: f.owasp as string,
        cwe: f.cwe as string,
        ...priorityOf(f.severity, context),
        history: events
          .filter((e) => e.finding_id === f.id)
          .map((e) => ({ from: e.from_status, to: e.to_status, note: e.note, at: e.created_at })),
      }))
      .sort((a, b) => isActive(a.status) - isActive(b.status) || b.riskScore - a.riskScore || a.title.localeCompare(b.title));
  }

  async answers(tx: Queryable, appId: string) {
    const { rows } = await tx.query('SELECT control_id, status, note FROM answers WHERE application_id=$1', [appId]);
    return rows as { control_id: string; status: AnswerStatus; note: string }[];
  }

  async posture(tx: Queryable, appId: string, catalog: Control[] = CATALOG) {
    const answers = await this.answers(tx, appId);
    return computePosture(catalog, new Map(answers.map((a) => [a.control_id, a.status])));
  }

  /** Um registro por dia, para acompanhar a evolução da postura. */
  async snapshot(tx: Queryable, appId: string) {
    const { score } = await this.posture(tx, appId);
    await tx.query(
      `INSERT INTO score_history (application_id, day, score, open_findings)
       VALUES ($1, (now() AT TIME ZONE 'America/Manaus')::date, $2, (SELECT count(*) FROM findings WHERE application_id=$1 AND status IN ('open','in_progress')))
       ON CONFLICT (application_id, day) DO UPDATE SET score = EXCLUDED.score, open_findings = EXCLUDED.open_findings`,
      [appId, score],
    );
  }
}
