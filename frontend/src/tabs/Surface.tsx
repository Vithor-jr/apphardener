import { api } from '../api';
import { Overview } from '../types';
import { ErrorMessage, Field, useSubmit } from '../ui';

export function Surface({ data, reload }: { data: Overview; reload: () => Promise<void> }) {
  const appId = data.application.id;
  const { onSubmit, error, busy } = useSubmit(async (form, element) => {
    await api('POST', `/applications/${appId}/components`, {
      type: form.get('type'),
      name: form.get('name'),
      address: form.get('address'),
      internetExposed: form.has('internetExposed'),
      requiresAuth: form.has('requiresAuth'),
      sensitive: form.has('sensitive'),
    });
    element.reset();
    await reload();
  });
  async function remove(id: string) {
    await api('DELETE', `/applications/${appId}/components/${id}`);
    await reload();
  }
  const yes = (v: boolean) => (v ? 'sim' : 'não');
  return (
    <>
      <p className="muted">Liste endpoints e serviços da aplicação. Exposições arriscadas viram achados automaticamente.</p>
      <form className="section grid" onSubmit={onSubmit}>
        <Field label="Tipo">
          <select name="type"><option value="endpoint">Endpoint</option><option value="service">Serviço / porta</option></select>
        </Field>
        <Field label="Nome"><input name="name" required maxLength={100} placeholder="Painel administrativo" /></Field>
        <Field label="Caminho ou porta"><input name="address" required maxLength={200} placeholder="/admin ou 5432/tcp" /></Field>
        <div className="wide row">
          <label><input type="checkbox" name="internetExposed" /> Acessível pela internet</label>
          <label><input type="checkbox" name="requiresAuth" /> Exige autenticação</label>
          <label><input type="checkbox" name="sensitive" /> Administrativo ou sensível</label>
        </div>
        <div className="wide"><ErrorMessage message={error} /><button className="primary" disabled={busy}>Adicionar</button></div>
      </form>
      {data.components.length > 0 && (
        <div className="section scroll">
          <table>
            <thead><tr><th>Nome</th><th>Endereço</th><th>Internet</th><th>Autenticação</th><th>Sensível</th><th /></tr></thead>
            <tbody>
              {data.components.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td><td><code>{c.address}</code></td><td>{yes(c.internetExposed)}</td>
                  <td>{yes(c.requiresAuth)}</td><td>{yes(c.sensitive)}</td>
                  <td><button className="link" onClick={() => remove(c.id)}>Remover</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
