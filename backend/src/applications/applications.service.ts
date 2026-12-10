import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CATALOG, CONTROLS_BY_ID } from '../checklist/catalog';
import { Audit } from '../common/audit';
import { CONFIG, Config } from '../config';
import { Database } from '../db/database';
import { FindingsService } from '../findings/findings.service';
import { lowerSeverity } from '../findings/scoring';
import { analyzeResponse } from '../scanner/analyze-headers';
import { fetchHeaders } from '../scanner/fetch-headers';
import { BlockedTargetError, resolveSafeTarget } from '../scanner/ssrf-guard';
import { AnswerDto, ApplicationDto, ComponentDto, FindingDto, FindingStatusDto } from './dto';
import { assessComponent, Component } from './surface';

const MAX_APPLICATIONS = 50;
const MAX_ITEMS = 200;

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly db: Database,
    private readonly findings: FindingsService,
    private readonly audit: Audit,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /**
   * Única porta de entrada para dados de uma aplicação: sempre filtra pelo dono.
   * Recurso alheio responde 404, sem revelar que existe (anti-IDOR).
   */
  async getOwned(userId: string, appId: string) {
    const [app] = await this.db.query('SELECT * FROM applications WHERE id=$1 AND owner_id=$2', [appId, userId]);
    if (!app) throw new NotFoundException('Aplicação não encontrada.');
    return app;
  }

  async list(userId: string) {
    const apps = await this.db.query('SELECT * FROM applications WHERE owner_id=$1 ORDER BY created_at DESC', [userId]);
    return Promise.all(
      apps.map(async (app) => {
        const posture = await this.findings.posture(this.db.reader, app.id);
        const active = (await this.findings.list(app.id, app as any)).filter(
          (f) => f.status === 'open' || f.status === 'in_progress',
        );
        return {
          ...this.present(app),
          score: posture.score,
          coverage: posture.coverage,
          openFindings: active.length,
          criticalFindings: active.filter((f) => f.severity === 'critical').length,
        };
      }),
    );
  }

  private present(app: any) {
    return {
      id: app.id, name: app.name, description: app.description, url: app.url, stack: app.stack,
      environment: app.environment, exposure: app.exposure, dataSensitivity: app.data_sensitivity,
    };
  }

  private values(dto: ApplicationDto) {
    return [dto.name, dto.description, dto.url, dto.stack, dto.environment, dto.exposure, dto.dataSensitivity];
  }

  async create(userId: string, dto: ApplicationDto, ip: string) {
    const [{ count }] = await this.db.query('SELECT count(*)::int AS count FROM applications WHERE owner_id=$1', [userId]);
    if (count >= MAX_APPLICATIONS) throw new BadRequestException(`Limite de ${MAX_APPLICATIONS} aplicações atingido.`);
    const [app] = await this.db.query(
      `INSERT INTO applications (owner_id, name, description, url, stack, environment, exposure, data_sensitivity)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [userId, ...this.values(dto)],
    );
    await this.audit.record('application.created', userId, ip, app.id);
    return this.present(app);
  }

  async update(userId: string, appId: string, dto: ApplicationDto) {
    await this.getOwned(userId, appId);
    const [app] = await this.db.query(
      `UPDATE applications SET name=$3, description=$4, url=$5, stack=$6, environment=$7, exposure=$8,
              data_sensitivity=$9, updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING *`,
      [appId, userId, ...this.values(dto)],
    );
    return this.present(app);
  }

  async remove(userId: string, appId: string, ip: string) {
    await this.getOwned(userId, appId);
    await this.db.query('DELETE FROM applications WHERE id=$1 AND owner_id=$2', [appId, userId]);
    await this.audit.record('application.deleted', userId, ip, appId);
  }

  async overview(userId: string, appId: string) {
    const app = await this.getOwned(userId, appId);
    const posture = await this.findings.posture(this.db.reader, appId);
    const findings = await this.findings.list(appId, app as any);
    const history = await this.db.query(
      `SELECT to_char(day,'YYYY-MM-DD') AS day, score, open_findings AS "openFindings"
       FROM score_history WHERE application_id=$1 ORDER BY day DESC LIMIT 30`,
      [appId],
    );
    const answers = await this.findings.answers(this.db.reader, appId);
    const components = await this.db.query<Component>(
      'SELECT * FROM components WHERE application_id=$1 ORDER BY created_at',
      [appId],
    );
    const scans = await this.db.query(
      `SELECT url, status_code AS "statusCode", results, created_at AS "createdAt"
       FROM scans WHERE application_id=$1 ORDER BY id DESC LIMIT 1`,
      [appId],
    );
    return {
      application: this.present(app),
      posture,
      findings,
      history: history.reverse(),
      answers: Object.fromEntries(answers.map((a) => [a.control_id, { status: a.status, note: a.note }])),
      components: components.map((c) => ({
        id: c.id, type: c.type, name: c.name, address: c.address,
        internetExposed: c.internet_exposed, requiresAuth: c.requires_auth, sensitive: c.sensitive,
      })),
      lastScan: scans[0] ?? null,
    };
  }

  async answer(userId: string, appId: string, controlId: string, dto: AnswerDto) {
    await this.getOwned(userId, appId);
    const control = CONTROLS_BY_ID.get(controlId);
    if (!control) throw new NotFoundException('Controle não encontrado.');
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO answers (application_id, control_id, status, note) VALUES ($1,$2,$3,$4)
         ON CONFLICT (application_id, control_id) DO UPDATE SET status=$3, note=$4, updated_at=now()`,
        [appId, controlId, dto.status, dto.note],
      );
      const key = `checklist:${controlId}`;
      if (dto.status === 'missing' || dto.status === 'partial') {
        const partial = dto.status === 'partial';
        await this.findings.report(tx, appId, {
          source: 'checklist',
          key,
          title: `${partial ? 'Controle parcial' : 'Controle ausente'}: ${control.title}`,
          description: dto.note ? `${control.risk} Observação da equipe: ${dto.note}` : control.risk,
          category: control.category,
          severity: partial ? lowerSeverity(control.severity) : control.severity,
          recommendation: control.fix,
          owasp: control.owasp,
          cwe: control.cwe,
        });
      } else {
        await this.findings.clear(tx, appId, key, dto.status === 'na' ? 'Controle marcado como não aplicável.' : 'Controle implementado.');
      }
      await this.findings.snapshot(tx, appId);
    });
  }

  async addComponent(userId: string, appId: string, dto: ComponentDto) {
    await this.getOwned(userId, appId);
    const [{ count }] = await this.db.query('SELECT count(*)::int AS count FROM components WHERE application_id=$1', [appId]);
    if (count >= MAX_ITEMS) throw new BadRequestException('Limite de componentes atingido.');
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO components (application_id, type, name, address, internet_exposed, requires_auth, sensitive)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [appId, dto.type, dto.name, dto.address, dto.internetExposed, dto.requiresAuth, dto.sensitive],
      );
      const issue = assessComponent(rows[0] as Component);
      if (issue) await this.findings.report(tx, appId, issue);
      await this.findings.snapshot(tx, appId);
    });
  }

  async removeComponent(userId: string, appId: string, componentId: string) {
    await this.getOwned(userId, appId);
    await this.db.transaction(async (tx) => {
      const { rowCount } = await tx.query('DELETE FROM components WHERE id=$1 AND application_id=$2', [componentId, appId]);
      if (!rowCount) throw new NotFoundException('Componente não encontrado.');
      await this.findings.clear(tx, appId, `surface:${componentId}`, 'Componente removido do inventário.');
      await this.findings.snapshot(tx, appId);
    });
  }

  async addFinding(userId: string, appId: string, dto: FindingDto) {
    await this.getOwned(userId, appId);
    const [{ count }] = await this.db.query(
      `SELECT count(*)::int AS count FROM findings WHERE application_id=$1 AND source='manual'`,
      [appId],
    );
    if (count >= MAX_ITEMS) throw new BadRequestException('Limite de achados manuais atingido.');
    await this.db.transaction(async (tx) => {
      const { rows } = await tx.query(
        `INSERT INTO findings (application_id, source, title, description, category, severity, recommendation)
         VALUES ($1,'manual',$2,$3,$4,$5,$6) RETURNING id`,
        [appId, dto.title, dto.description, dto.category, dto.severity, dto.recommendation],
      );
      await tx.query(`INSERT INTO finding_events (finding_id, to_status, note) VALUES ($1,'open','Registrado manualmente.')`, [rows[0].id]);
      await this.findings.snapshot(tx, appId);
    });
  }

  async changeFindingStatus(userId: string, appId: string, findingId: string, dto: FindingStatusDto) {
    await this.getOwned(userId, appId);
    if (dto.status === 'accepted' && dto.note.length < 10) {
      throw new BadRequestException('Para aceitar o risco, escreva uma justificativa (mínimo 10 caracteres).');
    }
    await this.findings.changeStatus(appId, findingId, dto.status, dto.note);
  }

  async scan(userId: string, appId: string, rawUrl: string, ip: string) {
    await this.getOwned(userId, appId);
    let url: URL;
    let status: number;
    let results;
    try {
      const target = await resolveSafeTarget(rawUrl, this.config.allowPrivateTargets);
      const response = await fetchHeaders(target);
      url = target.url;
      status = response.status;
      results = analyzeResponse(url, status, response.headers);
    } catch (error) {
      const blocked = error instanceof BlockedTargetError;
      await this.audit.record(blocked ? 'scan.blocked' : 'scan.failed', userId, ip, appId);
      // Não repassa o erro de rede: evita usar a ferramenta para mapear hosts.
      throw new BadRequestException(blocked ? (error as Error).message : 'Não foi possível obter resposta do alvo.');
    }
    // Parâmetros de consulta podem conter tokens: não são armazenados.
    const safeUrl = `${url.origin}${url.pathname}`;
    await this.db.transaction(async (tx) => {
      await tx.query('INSERT INTO scans (application_id, url, status_code, results) VALUES ($1,$2,$3,$4)', [
        appId, safeUrl, status, JSON.stringify(results),
      ]);
      for (const result of results) {
        const key = `scan:${result.id}`;
        if (result.passed) {
          await this.findings.clear(tx, appId, key, 'Verificação passiva aprovada.');
        } else {
          await this.findings.report(tx, appId, {
            source: 'scan', key,
            title: `Verificação HTTP reprovada: ${result.title}`,
            description: `Evidência em ${safeUrl}: ${result.evidence}`,
            category: result.category, severity: result.severity, recommendation: result.recommendation,
            owasp: result.owasp, cwe: result.cwe,
          });
        }
      }
      await this.findings.snapshot(tx, appId);
    });
    await this.audit.record('scan.executed', userId, ip, `${appId} ${url.origin}`);
    return { url: safeUrl, statusCode: status, results };
  }

  async reportData(userId: string, appId: string) {
    const app = await this.getOwned(userId, appId);
    return {
      application: app,
      posture: await this.findings.posture(this.db.reader, appId, CATALOG),
      findings: await this.findings.list(appId, app as any),
      components: await this.db.query('SELECT * FROM components WHERE application_id=$1 ORDER BY created_at', [appId]),
      generatedAt: new Date(),
    };
  }
}
