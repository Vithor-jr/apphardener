import { Control, Severity } from '../checklist/catalog';

export type AnswerStatus = 'implemented' | 'partial' | 'missing' | 'na';
export type FindingStatus = 'open' | 'in_progress' | 'resolved' | 'accepted';

const SEVERITY_WEIGHT: Record<Severity, number> = { critical: 8, high: 5, medium: 3, low: 1 };
const SEVERITY_POINTS: Record<Severity, number> = { critical: 4, high: 3, medium: 2, low: 1 };
const EXPOSURE_FACTOR = { public: 1.5, internal: 1, restricted: 0.75 };
const DATA_FACTOR = { low: 1, medium: 1.2, high: 1.5 };

export interface Context {
  exposure: keyof typeof EXPOSURE_FACTOR;
  data_sensitivity: keyof typeof DATA_FACTOR;
}

/** Prioridade = severidade x exposição x sensibilidade dos dados. */
export function priorityOf(severity: Severity, context: Context) {
  const riskScore =
    Math.round(SEVERITY_POINTS[severity] * EXPOSURE_FACTOR[context.exposure] * DATA_FACTOR[context.data_sensitivity] * 100) / 100;
  const priority = riskScore >= 6 ? 'P1' : riskScore >= 4 ? 'P2' : riskScore >= 2.5 ? 'P3' : 'P4';
  return { riskScore, priority };
}

export function lowerSeverity(severity: Severity): Severity {
  return ({ critical: 'high', high: 'medium', medium: 'low', low: 'low' } as const)[severity];
}

/**
 * Pontuação de 0 a 100, ponderada pela severidade. Itens "não se aplica" e não
 * respondidos ficam fora; a cobertura informa quanto do checklist foi avaliado.
 */
export function computePosture(catalog: Control[], answers: Map<string, AnswerStatus>) {
  const categories = new Map<string, { total: number; answered: number; earned: number; possible: number }>();
  for (const control of catalog) {
    const cat = categories.get(control.category) ?? { total: 0, answered: 0, earned: 0, possible: 0 };
    categories.set(control.category, cat);
    cat.total++;
    const status = answers.get(control.id);
    if (!status) continue;
    cat.answered++;
    if (status === 'na') continue;
    const weight = SEVERITY_WEIGHT[control.severity];
    cat.possible += weight;
    cat.earned += weight * (status === 'implemented' ? 1 : status === 'partial' ? 0.5 : 0);
  }
  const percent = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
  const list = [...categories].map(([category, v]) => ({
    category,
    answered: v.answered,
    total: v.total,
    score: percent(v.earned, v.possible),
  }));
  const sum = (key: 'earned' | 'possible' | 'answered' | 'total') =>
    [...categories.values()].reduce((acc, v) => acc + v[key], 0);
  return {
    score: percent(sum('earned'), sum('possible')),
    coverage: percent(sum('answered'), sum('total')) ?? 0,
    answered: sum('answered'),
    total: sum('total'),
    categories: list,
  };
}
