let csrfToken = '';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** O token de sessão fica em cookie HttpOnly; aqui só guardamos o anti-CSRF, em memória. */
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(csrfToken && { 'X-CSRF-Token': csrfToken }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-expired'));
    const message = Array.isArray(data?.message) ? data.message.join(' ') : data?.message;
    throw new ApiError(res.status, message ?? 'Não foi possível completar a ação.');
  }
  if (data?.csrfToken) csrfToken = data.csrfToken;
  return data as T;
}
