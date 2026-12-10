import { Overview, SEVERITY, Severity } from '../types';
import { Badge, Bar, tone } from '../ui';

export function Summary({ data, go }: { data: Overview; go: (tab: string) => void }) {
  const active = data.findings.filter((f) => f.status === 'open' || f.status === 'in_progress');
  const resolved = data.findings.filter((f) => f.status === 'resolved').length;
  return (
    <>
      <div className="stats">
        <div className="stat">
          <strong className={`score ${tone(data.posture.score)}`}>{data.posture.score ?? '–'}</strong>
          <span>Pontuação de postura (0–100)</span>
        </div>
        <div className="stat"><strong>{data.posture.coverage}%</strong><span>Checklist avaliado ({data.posture.answered}/{data.posture.total})</span></div>
        <div className="stat"><strong>{active.length}</strong><span>Achados ativos</span></div>
        <div className="stat"><strong>{resolved}</strong><span>Achados resolvidos</span></div>
      </div>

      {data.posture.answered === 0 && (
        <p className="empty">Comece pelo <button className="link" onClick={() => go('checklist')}>checklist de segurança</button>.</p>
      )}

      <div className="columns">
        <section className="section">
          <h2>Por categoria</h2>
          <ul className="list">
            {data.posture.categories.map((c) => (
              <li className="category" key={c.category}>
                <span>{c.category}</span>
                <Bar value={c.score} />
                <small>{c.score ?? '–'} · {c.answered}/{c.total}</small>
              </li>
            ))}
          </ul>
        </section>
        <section className="section">
          <h2>Corrigir primeiro</h2>
          {!active.length && <p className="muted">Nenhum achado ativo.</p>}
          <ol className="list">
            {active.slice(0, 5).map((f) => (
              <li className="top" key={f.id}>
                <span className="priority">{f.priority}</span>
                <span>{f.title}</span>
                <Badge severity={f.severity} />
              </li>
            ))}
          </ol>
          {active.length > 5 && <button className="link" onClick={() => go('findings')}>Ver todos os {active.length}</button>}
          <h2>Achados ativos por severidade</h2>
          <div className="row">
            {(Object.keys(SEVERITY) as Severity[]).map((s) => (
              <span key={s}><Badge severity={s} /> {active.filter((f) => f.severity === s).length}</span>
            ))}
          </div>
        </section>
      </div>

      <section className="section scroll">
        <h2>Evolução</h2>
        {!data.history.length ? <p className="muted">O histórico começa na primeira avaliação.</p> : (
          <table>
            <thead><tr><th>Dia</th><th>Pontuação</th><th>Achados ativos</th></tr></thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.day}><td>{h.day.split('-').reverse().join('/')}</td><td>{h.score ?? '–'}</td><td>{h.openFindings}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
