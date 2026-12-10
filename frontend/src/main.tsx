import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api';
import { ApplicationForm } from './ApplicationForm';
import { ApplicationPage } from './ApplicationPage';
import './styles.css';
import { AppSummary } from './types';
import { ErrorMessage, Field, tone, useSubmit } from './ui';
import Logotipo from './components/logotipo';

interface User { name: string; email: string }

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [registering, setRegistering] = useState(false);
  const { onSubmit, error, busy } = useSubmit(async (form) => {
    const { user } = await api('POST', registering ? '/auth/register' : '/auth/login', Object.fromEntries(form));
    onLogin(user);
  });
  return (
    <main className="login">
     <div className='login_content'>
       <div className='section_left'>
          <Logotipo/>
        </div>


          <form className="section_right" onSubmit={onSubmit} key={String(registering)}>
            <h1 className='title'>Bem vindo!</h1>
            {registering && <Field label="Nome"><input name="name" required minLength={2} maxLength={80} autoComplete="name" /></Field>}
            <Field label="E-mail">
              <input className='input' name="email" type="email" required maxLength={254} autoComplete="email" />
            </Field>
            
            
            <Field label="Senha" hint={registering ? 'Mínimo de 12 caracteres. Uma frase-senha funciona bem.' : undefined}>
            <input className='input' name="password" type="password" required minLength={registering ? 12 : 1} maxLength={128}
            autoComplete={registering ? 'new-password' : 'current-password'} />
            
            </Field>
            <ErrorMessage message={error} />
            
            <button className="primary" disabled={busy}>{registering ? 'Criar conta' : 'Entrar'}</button>
            <div className='container_link'>
              <button type="button" className="link" onClick={() => setRegistering(!registering)}>
                {registering ? 'Já tenho conta' : 'Criar uma conta'}
              </button>
            </div>
          </form>

     </div>
    </main>
  );
}

function ApplicationList() {
  const [apps, setApps] = useState<AppSummary[]>();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    api<AppSummary[]>('GET', '/applications').then(setApps).catch((e) => setError(e.message));
  }, []);
  return (
    <>
      <div className="row between">
        <h1>Aplicações</h1>
        <button className="primary" onClick={() => setCreating(!creating)}>{creating ? 'Cancelar' : 'Nova aplicação'}</button>
      </div>
      <ErrorMessage message={error} />
      {creating && <ApplicationForm onSaved={(app) => (location.hash = `/app/${app.id}/summary`)} />}
      {apps?.length === 0 && !creating && <p className="empty">Nenhuma aplicação cadastrada ainda.</p>}
      {!!apps?.length && (
        <>
          <div className="app-row list-head" aria-hidden="true">
            <span>Nota</span><span>Aplicação</span><span>Achados ativos</span><span>Críticos</span><span>Checklist</span>
          </div>
          <ul className="list apps">
            {apps.map((app) => (
              <li key={app.id}>
                <a className="app-row" href={`#/app/${app.id}/summary`}>
                  <strong className={`score ${tone(app.score)}`}>{app.score ?? '–'}</strong>
                  <strong>{app.name}</strong>
                  <span><span className="cell-label">Achados ativos: </span>{app.openFindings}</span>
                  <span><span className="cell-label">Críticos: </span>{app.criticalFindings}</span>
                  <span><span className="cell-label">Checklist: </span>{app.coverage}%</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Root() {
  const [user, setUser] = useState<User | null>();
  const [hash, setHash] = useState(location.hash);

  useEffect(() => {
    api('GET', '/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null));
    const onHash = () => setHash(location.hash);
    const onExpired = () => setUser(null);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('session-expired', onExpired);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('session-expired', onExpired);
    };
  }, []);

  if (user === undefined) return null;
  if (!user) return <Login onLogin={setUser} />;

  async function logout() {
    await api('POST', '/auth/logout');
    location.hash = '';
    setUser(null);
  }
  const match = /^#\/app\/([0-9a-f-]{36})\/(\w+)/.exec(hash);
  return (
    <>
      <header className="topbar">
        <a href="#" aria-label="AppHardener: início"><Logotipo compacto /></a>
        <div>{user.name} <button className="link" onClick={logout}>Sair</button></div>
      </header>
      <main>{match ? <ApplicationPage key={match[1]} id={match[1]} tab={match[2]} /> : <ApplicationList />}</main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Root /></StrictMode>);
