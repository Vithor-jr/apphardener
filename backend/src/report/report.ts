export interface ReportData {
  application: Record<string, any>;
  posture: { score: number | null; coverage: number; answered: number; total: number; categories: any[] };
  findings: any[];
  components: any[];
  generatedAt: Date;
}

const LABEL: Record<string, string> = {
  critical: 'Crítica', high: 'Alta', medium: 'Média', low: 'Baixa',
  open: 'Aberto', in_progress: 'Em correção', resolved: 'Resolvido', accepted: 'Risco aceito',
  development: 'Desenvolvimento', staging: 'Homologação', production: 'Produção',
  public: 'Pública (internet)', internal: 'Rede interna', restricted: 'Acesso restrito',
  data_low: 'Baixa', data_medium: 'Média', data_high: 'Alta',
};

export const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Neutraliza HTML e sintaxe Markdown em textos digitados pelo usuário. */
export const escapeMarkdown = (value: unknown) =>
  String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\\`*_\[\]()#|!~]/g, '\\$&')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function summary(data: ReportData) {
  const { application: app, posture, findings } = data;
  const active = findings.filter((f) => f.status === 'open' || f.status === 'in_progress');
  const accepted = findings.filter((f) => f.status === 'accepted');
  const resolved = findings.filter((f) => f.status === 'resolved');
  const facts: [string, string][] = [
    ['Aplicação', app.name],
    ['Descrição', app.description || '-'],
    ['URL', app.url || '-'],
    ['Tecnologias', app.stack || '-'],
    ['Ambiente', LABEL[app.environment]],
    ['Exposição', LABEL[app.exposure]],
    ['Sensibilidade dos dados', LABEL[`data_${app.data_sensitivity}`]],
    ['Pontuação de postura', posture.score === null ? 'Não avaliada' : `${posture.score}/100`],
    ['Cobertura do checklist', `${posture.answered} de ${posture.total} controles (${posture.coverage}%)`],
    ['Achados', `${active.length} ativos, ${accepted.length} com risco aceito, ${resolved.length} resolvidos`],
  ];
  return { facts, active, accepted, resolved };
}

const LIMITS =
  'Diagnóstico baseado em respostas declaradas pela equipe e em verificação passiva de cabeçalhos. ' +
  'Não substitui teste de invasão nem revisão de código.';

export function toMarkdown(data: ReportData): string {
  const { facts, active, accepted, resolved } = summary(data);
  const e = escapeMarkdown;
  const out = [`# Relatório de postura de segurança: ${e(data.application.name)}`, '',
    `Gerado em ${data.generatedAt.toLocaleString('pt-BR', { timeZone: 'America/Manaus' })} (Manaus).`, ''];
  out.push('## Resumo', '', ...facts.map(([k, v]) => `- **${k}:** ${e(v)}`), '');
  out.push('## Pontuação por categoria', '', '| Categoria | Pontuação | Avaliados |', '|---|---|---|',
    ...data.posture.categories.map((c) => `| ${c.category} | ${c.score ?? '-'} | ${c.answered}/${c.total} |`), '');
  out.push('## Plano de hardening (achados ativos por prioridade)', '');
  if (!active.length) out.push('Nenhum achado ativo.', '');
  for (const f of active) {
    out.push(`### ${f.priority} · ${e(f.title)}`, '',
      `- **Severidade:** ${LABEL[f.severity]} · **Situação:** ${LABEL[f.status]} · **Categoria:** ${e(f.category)}`);
    if (f.owasp) out.push(`- **Referência:** ${f.owasp} · ${f.cwe}`);
    if (f.description) out.push(`- **Descrição:** ${e(f.description)}`);
    out.push(`- **Correção recomendada:** ${e(f.recommendation)}`, '');
  }
  if (accepted.length) {
    out.push('## Riscos aceitos', '',
      ...accepted.map((f) => `- ${e(f.title)} (${LABEL[f.severity]}): ${e(f.history.at(-1)?.note || 'sem justificativa')}`), '');
  }
  if (resolved.length) out.push('## Corrigidos', '', ...resolved.map((f) => `- ${e(f.title)}`), '');
  if (data.components.length) {
    out.push('## Superfície de ataque declarada', '', '| Nome | Endereço | Internet | Autenticação | Sensível |', '|---|---|---|---|---|',
      ...data.components.map((c) => `| ${e(c.name)} | ${e(c.address)} | ${c.internet_exposed ? 'sim' : 'não'} | ${c.requires_auth ? 'sim' : 'não'} | ${c.sensitive ? 'sim' : 'não'} |`), '');
  }
  out.push('---', '', LIMITS, '');
  return out.join('\n');
}

export function toHtml(data: ReportData): string {
  const { facts, active, accepted, resolved } = summary(data);
  const e = escapeHtml;
  const table = (head: string[], rows: unknown[][]) =>
    `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`;
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório: ${e(data.application.name)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:820px;margin:32px auto;padding:0 16px;color:#17202a}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #d5dbe1;padding:6px 8px;text-align:left;vertical-align:top}
article{border-left:4px solid #94a3b8;padding:2px 12px;margin:12px 0;break-inside:avoid}.critical{border-color:#b91c1c}
.high{border-color:#ea580c}.medium{border-color:#ca8a04}.low{border-color:#2563eb}small{color:#52606d}</style></head><body>
<h1>Relatório de postura de segurança</h1>
<p><small>Gerado em ${e(data.generatedAt.toLocaleString('pt-BR', { timeZone: 'America/Manaus' }))} (Manaus). Para PDF, use Imprimir &gt; Salvar como PDF.</small></p>
<h2>Resumo</h2>${table(['Item', 'Valor'], facts)}
<h2>Pontuação por categoria</h2>${table(['Categoria', 'Pontuação', 'Avaliados'], data.posture.categories.map((c) => [c.category, c.score ?? '-', `${c.answered}/${c.total}`]))}
<h2>Plano de hardening</h2>
${active.length ? active.map((f) => `<article class="${e(f.severity)}"><h3>${e(f.priority)} · ${e(f.title)}</h3>
<p><small>Severidade ${e(LABEL[f.severity])} · ${e(LABEL[f.status])} · ${e(f.category)}${f.owasp ? ` · ${e(f.owasp)} · ${e(f.cwe)}` : ''}</small></p>
${f.description ? `<p>${e(f.description)}</p>` : ''}<p><strong>Correção:</strong> ${e(f.recommendation)}</p></article>`).join('') : '<p>Nenhum achado ativo.</p>'}
${accepted.length ? `<h2>Riscos aceitos</h2>${table(['Achado', 'Justificativa'], accepted.map((f) => [f.title, f.history.at(-1)?.note || '-']))}` : ''}
${resolved.length ? `<h2>Corrigidos</h2><ul>${resolved.map((f) => `<li>${e(f.title)}</li>`).join('')}</ul>` : ''}
${data.components.length ? `<h2>Superfície de ataque declarada</h2>${table(['Nome', 'Endereço', 'Internet', 'Autenticação', 'Sensível'], data.components.map((c) => [c.name, c.address, c.internet_exposed ? 'sim' : 'não', c.requires_auth ? 'sim' : 'não', c.sensitive ? 'sim' : 'não']))}` : ''}
<hr><p><small>${LIMITS}</small></p></body></html>`;
}
