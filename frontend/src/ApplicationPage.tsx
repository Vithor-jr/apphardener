import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { ApplicationForm } from './ApplicationForm';
import { Checklist } from './tabs/Checklist';
import { Findings } from './tabs/Findings';
import { ScanTab } from './tabs/ScanTab';
import { Summary } from './tabs/Summary';
import { Surface } from './tabs/Surface';
import { Control, ENVIRONMENT, EXPOSURE, Overview } from './types';
import { ErrorMessage } from './ui';

const TABS = {
  summary: 'Visão geral', checklist: 'Checklist', findings: 'Achados', surface: 'Superfície',
  scan: 'Verificação HTTP', settings: 'Relatório e dados',
};

export function ApplicationPage({ id, tab }: { id: string; tab: string }) {
  const [data, setData] = useState<Overview>();
  const [catalog, setCatalog] = useState<Control[]>([]);
  const [error, setError] = useState('');
  const reload = useCallback(async () => setData(await api<Overview>('GET', `/applications/${id}`)), [id]);

  useEffect(() => {
    setData(undefined);
    reload().catch((e) => setError(e.message));
    api<Control[]>('GET', '/catalog').then(setCatalog).catch((e) => setError(e.message));
  }, [reload]);

  const go = (next: string) => (location.hash = `/app/${id}/${next}`);
  if (error) return <ErrorMessage message={error} />;
  if (!data) return <p>Carregando…</p>;
  const app = data.application;

  async function remove() {
    if (!confirm(`Excluir "${app.name}" e todos os seus achados? Não é possível desfazer.`)) return;
    await api('DELETE', `/applications/${id}`);
    location.hash = '';
  }

  return (
    <>
      <a href="#">← Aplicações</a>
      <h1>{app.name}</h1>
      <p className="muted">{ENVIRONMENT[app.environment as keyof typeof ENVIRONMENT]} · {EXPOSURE[app.exposure as keyof typeof EXPOSURE]}{app.stack && ` · ${app.stack}`}</p>
      <nav className="tabs">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} className={tab === key ? 'on' : ''} onClick={() => go(key)}>{label}</button>
        ))}
      </nav>
      {tab === 'summary' && <Summary data={data} go={go} />}
      {tab === 'checklist' && catalog.length > 0 && <Checklist data={data} catalog={catalog} reload={reload} />}
      {tab === 'findings' && <Findings data={data} reload={reload} />}
      {tab === 'surface' && <Surface data={data} reload={reload} />}
      {tab === 'scan' && <ScanTab data={data} reload={reload} />}
      {tab === 'settings' && (
        <>
          <section className="section split">
            <div>
              <h2>Relatório de postura</h2>
              <p className="muted">Resumo, pontuação por categoria e plano de hardening por prioridade.</p>
            </div>
            <div className="row">
              <a className="button primary" href={`/api/applications/${id}/report`}>Baixar HTML</a>
              <a className="button" href={`/api/applications/${id}/report?format=md`}>Baixar Markdown</a>
            </div>
          </section>
          <h2>Dados da aplicação</h2>
          <ApplicationForm key={app.id} initial={app} onSaved={() => reload()} />
          <button className="danger" onClick={remove}>Excluir aplicação</button>
        </>
      )}
    </>
  );
}
