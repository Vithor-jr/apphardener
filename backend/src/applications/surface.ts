import { DetectedIssue } from '../findings/findings.service';

const DATA_PORTS = new Map([
  [1433, 'SQL Server'], [1521, 'Oracle'], [3306, 'MySQL'], [5432, 'PostgreSQL'], [5984, 'CouchDB'],
  [6379, 'Redis'], [9200, 'Elasticsearch'], [11211, 'Memcached'], [27017, 'MongoDB'],
]);
const REMOTE_PORTS = new Map([[21, 'FTP'], [23, 'Telnet'], [3389, 'RDP'], [5900, 'VNC'], [2375, 'Docker API']]);

export interface Component {
  id: string;
  type: string;
  name: string;
  address: string;
  internet_exposed: boolean;
  requires_auth: boolean;
  sensitive: boolean;
}

/** Regras de superfície de ataque sobre o inventário declarado pela equipe. */
export function assessComponent(item: Component): DetectedIssue | null {
  if (!item.internet_exposed) return null;
  const base = {
    source: 'surface' as const,
    key: `surface:${item.id}`,
    category: 'Exposição e rede',
    owasp: 'A02:2025 Security Misconfiguration',
    cwe: 'CWE-284',
    description: `${item.name} (${item.address}) foi declarado como acessível pela internet.`,
  };
  const port = item.type === 'service' ? Number(/(\d{1,5})(?:\/(?:tcp|udp))?$/i.exec(item.address)?.[1]) : NaN;
  if (DATA_PORTS.has(port)) {
    return { ...base, severity: 'critical', title: `${DATA_PORTS.get(port)} exposto à internet: ${item.name}`,
      recommendation: 'Mova o serviço para rede privada e bloqueie a porta no firewall; acesse por VPN ou túnel SSH.' };
  }
  if (REMOTE_PORTS.has(port)) {
    return { ...base, severity: 'high', title: `${REMOTE_PORTS.get(port)} exposto à internet: ${item.name}`,
      recommendation: 'Desative o serviço ou restrinja o acesso a VPN e endereços autorizados.' };
  }
  if (item.sensitive && !item.requires_auth) {
    return { ...base, severity: 'critical', title: `Recurso sensível sem autenticação: ${item.name}`,
      recommendation: 'Exija autenticação e autorização, ou retire o recurso da internet.' };
  }
  if (item.sensitive) {
    return { ...base, severity: 'medium', title: `Recurso sensível acessível pela internet: ${item.name}`,
      recommendation: 'Restrinja por rede (VPN, lista de IPs) e exija segundo fator.' };
  }
  return null;
}
