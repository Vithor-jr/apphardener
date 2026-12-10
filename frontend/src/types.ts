export type Severity = 'critical' | 'high' | 'medium' | 'low';
export type FindingStatus = 'open' | 'in_progress' | 'resolved' | 'accepted';
export type AnswerStatus = 'implemented' | 'partial' | 'missing' | 'na';

export interface Application {
  id: string;
  name: string;
  description: string;
  url: string;
  stack: string;
  environment: string;
  exposure: string;
  dataSensitivity: string;
}

export interface AppSummary extends Application {
  score: number | null;
  coverage: number;
  openFindings: number;
  criticalFindings: number;
}

export interface Control {
  id: string;
  category: string;
  title: string;
  severity: Severity;
  owasp: string;
  cwe: string;
  risk: string;
  verify: string;
  fix: string;
}

export interface Finding {
  id: string;
  source: string;
  title: string;
  description: string;
  category: string;
  severity: Severity;
  recommendation: string;
  status: FindingStatus;
  owasp: string;
  cwe: string;
  priority: string;
  history: { from: string | null; to: FindingStatus; note: string; at: string }[];
}

export interface Component {
  id: string;
  type: string;
  name: string;
  address: string;
  internetExposed: boolean;
  requiresAuth: boolean;
  sensitive: boolean;
}

export interface Scan {
  url: string;
  statusCode: number;
  createdAt?: string;
  results: { id: string; title: string; passed: boolean; severity: Severity; evidence: string; recommendation: string }[];
}

export interface Overview {
  application: Application;
  posture: {
    score: number | null;
    coverage: number;
    answered: number;
    total: number;
    categories: { category: string; score: number | null; answered: number; total: number }[];
  };
  findings: Finding[];
  history: { day: string; score: number | null; openFindings: number }[];
  answers: Record<string, { status: AnswerStatus; note: string }>;
  components: Component[];
  lastScan: Scan | null;
}

export const SEVERITY: Record<Severity, string> = { critical: 'Crítica', high: 'Alta', medium: 'Média', low: 'Baixa' };
export const STATUS: Record<FindingStatus, string> = {
  open: 'Aberto', in_progress: 'Em correção', resolved: 'Resolvido', accepted: 'Risco aceito',
};
export const ANSWER: Record<AnswerStatus, string> = {
  implemented: 'Implementado', partial: 'Parcial', missing: 'Ausente', na: 'Não se aplica',
};
export const ENVIRONMENT = { development: 'Desenvolvimento', staging: 'Homologação', production: 'Produção' };
export const EXPOSURE = { public: 'Pública (internet)', internal: 'Rede interna', restricted: 'Acesso restrito' };
export const SENSITIVITY = { low: 'Baixa', medium: 'Média (dados pessoais)', high: 'Alta (credenciais, saúde, financeiro)' };
