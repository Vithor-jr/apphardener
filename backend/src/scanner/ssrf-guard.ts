import { lookup } from 'node:dns/promises';
import * as ipaddr from 'ipaddr.js';

export class BlockedTargetError extends Error {}

const ALWAYS_ALLOWED_PORTS = [80, 443];

/** Faixas liberadas apenas em modo laboratório (ALLOW_PRIVATE_TARGETS=true). */
const LAB_RANGES = new Set(['loopback', 'private', 'uniqueLocal']);

export function isAddressAllowed(address: string, allowPrivate: boolean): boolean {
  if (!ipaddr.isValid(address)) return false;
  // process() converte IPv4 mapeado em IPv6 (::ffff:127.0.0.1) para IPv4.
  const range = ipaddr.process(address).range();
  // Link-local (inclui 169.254.169.254, metadados de nuvem) nunca é liberado.
  return range === 'unicast' || (allowPrivate && LAB_RANGES.has(range));
}

export interface SafeTarget {
  url: URL;
  address: string;
  family: 4 | 6;
}

/**
 * Valida a URL e resolve o nome UMA vez. A conexão deve usar o endereço
 * devolvido aqui, o que impede DNS rebinding entre a checagem e o uso.
 */
export async function resolveSafeTarget(
  raw: string,
  allowPrivate: boolean,
  resolver: (host: string) => Promise<{ address: string; family: number }[]> = (host) => lookup(host, { all: true }),
): Promise<SafeTarget> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedTargetError('URL inválida.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BlockedTargetError('Apenas URLs http:// ou https:// são aceitas.');
  }
  if (url.username || url.password) throw new BlockedTargetError('A URL não pode conter usuário ou senha.');
  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
  const devPort = (port >= 3000 && port <= 3999) || (port >= 8000 && port <= 8999);
  if (!ALWAYS_ALLOWED_PORTS.includes(port) && !devPort) {
    throw new BlockedTargetError('Porta não permitida (use 80, 443, 3000-3999 ou 8000-8999).');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  let addresses: { address: string; family: number }[];
  if (ipaddr.isValid(host)) {
    addresses = [{ address: host, family: host.includes(':') ? 6 : 4 }];
  } else {
    try {
      addresses = await resolver(host);
    } catch {
      throw new BlockedTargetError('Não foi possível resolver o nome do host.');
    }
  }
  if (!addresses.length || !addresses.every((a) => isAddressAllowed(a.address, allowPrivate))) {
    throw new BlockedTargetError('Destino bloqueado: endereço interno ou reservado.');
  }
  return { url, address: addresses[0].address, family: addresses[0].family as 4 | 6 };
}
