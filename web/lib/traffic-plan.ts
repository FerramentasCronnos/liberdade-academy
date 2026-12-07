/**
 * Playbook de tráfico (Meta Ads) das Bank Offers: contas de orçamento por fase e regras de decisão.
 * Fase 1 (prova): CBO 1-1-1, ⅓ da comissão por dia, 2 dias, meta 2 vendas.
 * Fase 2 (pré-escala): 1-1-1, 1-3-1 e 1-5-1 juntas, 1 comissão por dia em cada, 2 dias, meta 3 vendas por campanha.
 * Fase 3 (escala): formato vencedor duplicado 6 a 10×, 3 comissões por dia em cada; ajuste diário pelo CAC máximo.
 */

/** CAC máximo recomendado por produto (dólares por venda). */
export const MAX_CAC: Record<string, number> = { mva: 50, tamefy: 20, ayuno: 20 };

export interface PhaseBudget {
  /** Fase 1: por anúncio testado. */
  testDaily: number;
  testTotal: number;
  /** Fase 2: as 3 campanhas juntas. */
  preDailyEach: number;
  preDaily: number;
  preTotal: number;
  /** Fase 3: por campanha e o dia todo com 6 e com 10 cópias. */
  scaleDailyEach: number;
  scaleDailyMin: number;
  scaleDailyMax: number;
}

export function phaseBudget(commission: number): PhaseBudget {
  const c = Math.max(0, commission);
  return {
    testDaily: c / 3,
    testTotal: (c / 3) * 2,
    preDailyEach: c,
    preDaily: c * 3,
    preTotal: c * 3 * 2,
    scaleDailyEach: c * 3,
    scaleDailyMin: c * 3 * 6,
    scaleDailyMax: c * 3 * 10,
  };
}

export interface BudgetPlan {
  budget: PhaseBudget;
  /** Quantos anúncios dá para testar com todo o valor. */
  testsWithAll: number;
  /** Quantos anúncios dá para testar guardando o valor da pré-escala. */
  testsKeepingPreScale: number;
  /** O valor cobre a pré-escala de um anúncio vencedor? */
  coversPreScale: boolean;
  /** Mínimo para testar 1 anúncio e, se vender, fazer a pré-escala. */
  minimumToStart: number;
}

export function budgetPlan(invest: number, commission: number): BudgetPlan {
  const budget = phaseBudget(commission);
  const money = Math.max(0, invest);
  const per = budget.testTotal;
  const testsWithAll = per > 0 ? Math.floor(money / per + 1e-9) : 0;
  const rest = money - budget.preTotal;
  const testsKeepingPreScale = per > 0 && rest > 0 ? Math.floor(rest / per + 1e-9) : 0;
  return {
    budget,
    testsWithAll,
    testsKeepingPreScale,
    coversPreScale: money >= budget.preTotal + per,
    minimumToStart: budget.preTotal + per,
  };
}

export type Verdict = 'avanza' | 'pausa' | 'aumenta' | 'reduce';

export interface Decision {
  verdict: Verdict;
  detail: string;
}

/** Fase 1 e 2: venda contada no fim dos 2 dias da campanha. */
export function decideTest(phase: 1 | 2, sales: number): Decision {
  const goal = phase === 1 ? 2 : 3;
  if (sales >= goal) {
    return {
      verdict: 'avanza',
      detail: phase === 1 ? 'Anuncio validado. Pasa a la preescala.' : 'Ese formato sostuvo la meta. Pasa a la escala.',
    };
  }
  return {
    verdict: 'pausa',
    detail: phase === 1 ? `Menos de ${goal} ventas en 2 días: pausa la campaña y prueba otro anuncio.` : `Menos de ${goal} ventas: pausa ese formato.`,
  };
}

/** Fase 3: decisão diária por campanha, pelo resultado de ontem. */
export function decideScale(input: { spend: number; sales: number; daysMissed: number; maxCac: number }): Decision & { cac: number | null } {
  const cac = input.sales > 0 ? input.spend / input.sales : null;
  const hit = cac != null && cac <= input.maxCac;
  if (hit) return { verdict: 'aumenta', detail: 'Cumpliste la meta ayer: sube el presupuesto entre 10% y 30%.', cac };
  if (input.daysMissed + 1 >= 3) {
    return { verdict: 'pausa', detail: 'De 3 a 5 días seguidos sin cumplir la meta: pausa esta campaña.', cac };
  }
  return { verdict: 'reduce', detail: 'No cumpliste la meta ayer: baja el presupuesto entre 10% y 20%.', cac };
}
