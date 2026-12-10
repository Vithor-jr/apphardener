import { FormEvent, ReactNode, useState } from 'react';
import { SEVERITY, Severity } from './types';

export const Badge = ({ severity }: { severity: Severity }) => <span className={`badge ${severity}`}>{SEVERITY[severity]}</span>;

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className='label'>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Options({ values }: { values: Record<string, string> }) {
  return (
    <>
      {Object.entries(values).map(([value, label]) => (
        <option key={value} value={value}>{label}</option>
      ))}
    </>
  );
}

export const tone = (score: number | null) => (score === null ? 'none' : score >= 80 ? 'good' : score >= 50 ? 'fair' : 'bad');

export function Bar({ value }: { value: number | null }) {
  return (
    <div className="bar" role="img" aria-label={value === null ? 'não avaliado' : `${value} de 100`}>
      <div className={tone(value)} style={{ width: `${value ?? 0}%` }} />
    </div>
  );
}

/** Envio de formulário com estado de carregamento e mensagem de erro. */
export function useSubmit(action: (form: FormData, element: HTMLFormElement) => Promise<void>) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      await action(new FormData(element), element);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { onSubmit, error, busy };
}

export const ErrorMessage = ({ message }: { message: string }) =>
  message ? <p className="error" role="alert">{message}</p> : null;
