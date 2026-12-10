import { api } from '../api';
import { Overview } from '../types';
import { Badge, ErrorMessage, Field, useSubmit } from '../ui';

export function ScanTab({ data, reload }: { data: Overview; reload: () => Promise<void> }) {
  const { onSubmit, error, busy } = useSubmit(async (form) => {
    await api('POST', `/applications/${data.application.id}/scan`, {
      url: form.get('url'),
      authorized: form.has('authorized'),
    });
    await reload();
  });
  const scan = data.lastScan;
  return (
    <>
      <p className="muted">
        Faz uma única requisição GET e avalia cabeçalhos e cookies. Não envia ataques, não segue redirecionamentos e não navega pelo site.
      </p>
      <form className="section" onSubmit={onSubmit}>
        <Field label="URL do alvo"><input name="url" type="url" required maxLength={500} defaultValue={data.application.url} placeholder="https://" /></Field>
        <label className="consent"><input type="checkbox" name="authorized" required /> Declaro que tenho autorização para analisar este alvo.</label>
        <ErrorMessage message={error} />
        <button className="primary" disabled={busy}>{busy ? 'Verificando…' : 'Verificar'}</button>
      </form>
      {scan && (
        <div className="section scroll">
          <p><small><code>{scan.url}</code> respondeu {scan.statusCode}{scan.createdAt && ` · ${new Date(scan.createdAt).toLocaleString('pt-BR')}`}</small></p>
          <table>
            <thead><tr><th>Resultado</th><th>Verificação</th><th>Evidência e recomendação</th></tr></thead>
            <tbody>
              {scan.results.map((r) => (
                <tr key={r.id}>
                  <td>{r.passed ? <span className="badge ok">Aprovado</span> : <Badge severity={r.severity} />}</td>
                  <td>{r.title}</td>
                  <td><code>{r.evidence}</code>{!r.passed && <div>{r.recommendation}</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
