import { IncomingHttpHeaders, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { SafeTarget } from './ssrf-guard';

const TIMEOUT_MS = 6000;

export interface TargetResponse {
  status: number;
  headers: IncomingHttpHeaders;
}

/** Um único GET, sem seguir redirecionamentos e sem ler o corpo. */
export function fetchHeaders({ url, address, family }: SafeTarget): Promise<TargetResponse> {
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = send(
      url,
      {
        method: 'GET',
        agent: false,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'User-Agent': 'AppHardener/1.0 (verificacao passiva autorizada)', Accept: 'text/html,*/*' },
        // Fixa a conexão no endereço já validado.
        lookup: (_host, options: any, callback: any) =>
          options?.all ? callback(null, [{ address, family }]) : callback(null, address, family),
      },
      (res) => {
        resolve({ status: res.statusCode ?? 0, headers: res.headers });
        res.destroy();
      },
    );
    req.on('error', reject);
    req.end();
  });
}
