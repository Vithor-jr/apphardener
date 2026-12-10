import { api } from './api';
import { Application, ENVIRONMENT, EXPOSURE, SENSITIVITY } from './types';
import { ErrorMessage, Field, Options, useSubmit } from './ui';

export function ApplicationForm({ initial, onSaved }: { initial?: Application; onSaved: (app: Application) => void }) {
  const { onSubmit, error, busy } = useSubmit(async (form) => {
    const body = Object.fromEntries(form);
    onSaved(await api(initial ? 'PUT' : 'POST', initial ? `/applications/${initial.id}` : '/applications', body));
  });
  return (
    <form className="section grid" onSubmit={onSubmit}>
      <Field label="Nome"><input name="name" required minLength={2} maxLength={100} defaultValue={initial?.name} /></Field>
      <Field label="URL (opcional)"><input name="url" type="url" maxLength={500} placeholder="https://" defaultValue={initial?.url} /></Field>
      <Field label="Tecnologias"><input name="stack" maxLength={200} placeholder="React, NestJS, PostgreSQL" defaultValue={initial?.stack} /></Field>
      <Field label="Ambiente">
        <select name="environment" defaultValue={initial?.environment ?? 'development'}><Options values={ENVIRONMENT} /></select>
      </Field>
      <Field label="Exposição" hint="Influencia a prioridade dos achados.">
        <select name="exposure" defaultValue={initial?.exposure ?? 'public'}><Options values={EXPOSURE} /></select>
      </Field>
      <Field label="Sensibilidade dos dados" hint="Influencia a prioridade dos achados.">
        <select name="dataSensitivity" defaultValue={initial?.dataSensitivity ?? 'medium'}><Options values={SENSITIVITY} /></select>
      </Field>
      <div className="wide">
        <Field label="Descrição"><textarea name="description" maxLength={1000} rows={2} defaultValue={initial?.description} /></Field>
      </div>
      <div className="wide">
        <ErrorMessage message={error} />
        <button className="primary" disabled={busy}>{initial ? 'Salvar alterações' : 'Cadastrar aplicação'}</button>
      </div>
    </form>
  );
}
