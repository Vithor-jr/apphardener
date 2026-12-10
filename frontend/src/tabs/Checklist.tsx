import { useState } from 'react';
import { api } from '../api';
import { ANSWER, AnswerStatus, Control, Overview } from '../types';
import { Badge, ErrorMessage } from '../ui';

function Item({ appId, control, answer, reload }: {
  appId: string; control: Control; answer?: { status: AnswerStatus; note: string }; reload: () => Promise<void>;
}) {
  const [note, setNote] = useState(answer?.note ?? '');
  const [error, setError] = useState('');
  async function save(status: AnswerStatus) {
    setError('');
    try {
      await api('PUT', `/applications/${appId}/answers/${control.id}`, { status, note });
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <li className="control" data-control={control.id}>
      <header>
        <div><code>{control.id}</code> <strong>{control.title}</strong></div>
        <Badge severity={control.severity} />
      </header>
      <p className="muted">{control.risk}</p>
      <details>
        <summary>Como verificar e corrigir</summary>
        <p><b>Verificar:</b> {control.verify}</p>
        <p><b>Corrigir:</b> {control.fix}</p>
        <p><small>{control.owasp} · {control.cwe}</small></p>
      </details>
      <div className="row answers" role="group" aria-label={`Situação do controle ${control.id}`}>
        {(Object.keys(ANSWER) as AnswerStatus[]).map((s) => (
          <button key={s} className={answer?.status === s ? `on ${s}` : ''} aria-pressed={answer?.status === s} onClick={() => save(s)}>
            {ANSWER[s]}
          </button>
        ))}
      </div>
      <input
        aria-label="Evidência ou observação"
        placeholder="Evidência ou observação (opcional)"
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => answer && note !== answer.note && save(answer.status)}
      />
      <ErrorMessage message={error} />
    </li>
  );
}

export function Checklist({ data, catalog, reload }: { data: Overview; catalog: Control[]; reload: () => Promise<void> }) {
  const [category, setCategory] = useState('');
  const categories = [...new Set(catalog.map((c) => c.category))];
  const current = category || categories[0];
  return (
    <>
      <div className="chips">
        {categories.map((c) => {
          const stats = data.posture.categories.find((x) => x.category === c);
          return (
            <button key={c} className={c === current ? 'on' : ''} onClick={() => setCategory(c)}>
              {c} <small>{stats?.answered}/{stats?.total}</small>
            </button>
          );
        })}
      </div>
      <ul className="list">
      {catalog.filter((c) => c.category === current).map((control) => (
        <Item key={control.id} appId={data.application.id} control={control} answer={data.answers[control.id]} reload={reload} />
      ))}
      </ul>
    </>
  );
}
