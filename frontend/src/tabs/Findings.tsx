import { useState } from 'react';
import { api } from '../api';
import { Finding, FindingStatus, Overview, SEVERITY, STATUS } from '../types';
import { Badge, ErrorMessage, Field, Options, useSubmit } from '../ui';

const SOURCE: Record<string, string> = { checklist: 'Checklist', scan: 'Verificação HTTP', surface: 'Superfície', manual: 'Manual' };

function Item({ appId, finding, reload }: { appId: string; finding: Finding; reload: () => Promise<void> }) {
  const { onSubmit, error, busy } = useSubmit(async (form, element) => {
    await api('PUT', `/applications/${appId}/findings/${finding.id}`, Object.fromEntries(form));
    element.reset();
    await reload();
  });
  return (
    <li className={`finding ${finding.severity}`}>
      <header>
        <div><span className="priority">{finding.priority}</span> <strong>{finding.title}</strong></div>
        <Badge severity={finding.severity} />
      </header>
      <p><small>{STATUS[finding.status]} · {SOURCE[finding.source]} · {finding.category}{finding.owasp && ` · ${finding.owasp} · ${finding.cwe}`}</small></p>
      {finding.description && <p>{finding.description}</p>}
      <p><b>Recomendação:</b> {finding.recommendation}</p>
      <details>
        <summary>Atualizar situação e histórico</summary>
        <form className="row" onSubmit={onSubmit} key={finding.status}>
          <select name="status" aria-label="Nova situação" defaultValue={finding.status}><Options values={STATUS} /></select>
          <input name="note" aria-label="Nota" placeholder="Nota (obrigatória para aceitar o risco)" maxLength={1000} />
          <button disabled={busy}>Salvar</button>
        </form>
        <ErrorMessage message={error} />
        <ul className="history">
          {finding.history.map((h, i) => (
            <li key={i}>{new Date(h.at).toLocaleString('pt-BR')}: <b>{STATUS[h.to]}</b>{h.note && ` — ${h.note}`}</li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export function Findings({ data, reload }: { data: Overview; reload: () => Promise<void> }) {
  const [filter, setFilter] = useState<'active' | 'all' | FindingStatus>('active');
  const [adding, setAdding] = useState(false);
  const appId = data.application.id;
  const shown = data.findings.filter((f) =>
    filter === 'all' ? true : filter === 'active' ? f.status === 'open' || f.status === 'in_progress' : f.status === filter,
  );
  const { onSubmit, error, busy } = useSubmit(async (form) => {
    await api('POST', `/applications/${appId}/findings`, Object.fromEntries(form));
    setAdding(false);
    await reload();
  });
  return (
    <>
      <div className="row between">
        <select aria-label="Filtrar achados" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
          <Options values={{ active: 'Ativos', ...STATUS, all: 'Todos' }} />
        </select>
        <button onClick={() => setAdding(!adding)}>{adding ? 'Cancelar' : 'Registrar achado manual'}</button>
      </div>
      {adding && (
        <form className="section grid" onSubmit={onSubmit}>
          <Field label="Título"><input name="title" required minLength={3} maxLength={150} /></Field>
          <Field label="Categoria"><input name="category" required minLength={2} maxLength={60} /></Field>
          <Field label="Severidade"><select name="severity" defaultValue="medium"><Options values={SEVERITY} /></select></Field>
          <div className="wide"><Field label="Descrição"><textarea name="description" maxLength={2000} rows={2} /></Field></div>
          <div className="wide"><Field label="Recomendação de correção"><textarea name="recommendation" required minLength={3} maxLength={2000} rows={2} /></Field></div>
          <div className="wide"><ErrorMessage message={error} /><button className="primary" disabled={busy}>Registrar</button></div>
        </form>
      )}
      {!shown.length && <p className="empty">Nenhum achado neste filtro.</p>}
      <ul className="list">
        {shown.map((f) => <Item key={f.id} appId={appId} finding={f} reload={reload} />)}
      </ul>
    </>
  );
}
