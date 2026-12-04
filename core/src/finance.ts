import { ONE, PERCENT, ZERO } from './math';

export interface YearOne {
  importSaving: number;
  exportIncome: number;
  omCost: number | null;
  benefit: number;
}

export function yearOne(input: {
  selfConsumedKwh: number;
  exportedKwh: number;
  importRate: number;
  exportRate: number;
  omCost: number | null;
}): YearOne {
  const importSaving = input.selfConsumedKwh * input.importRate;
  const exportIncome = input.exportedKwh * input.exportRate;
  const benefit = input.omCost === null ? importSaving + exportIncome : importSaving + exportIncome - input.omCost;
  return { importSaving, exportIncome, omCost: input.omCost, benefit };
}

/** Year index starts at 0 for year 1. A zero escalation leaves today's prices unchanged. */
export function escalated(amount: number, escalationPercent: number, yearIndex: number): number {
  if (escalationPercent === ZERO || yearIndex === ZERO) {
    return amount;
  }
  const rate = escalationPercent / PERCENT;
  return amount * (ONE + rate) ** yearIndex;
}

export function simplePayback(capex: number, year1Benefit: number): number | null {
  if (capex <= ZERO || year1Benefit <= ZERO) {
    return null;
  }
  return capex / year1Benefit;
}

export function resolvePayback(input: {
  userCapex: number | null;
  bandPerKwp: number | null;
  kwp: number | null;
  showPayback: boolean;
  year1Benefit: number | null;
}): { mode: 'hidden' | 'user' | 'bands'; years: number | null; capex: number | null } {
  if (input.userCapex !== null && input.userCapex > ZERO && input.year1Benefit !== null) {
    return { mode: 'user', years: simplePayback(input.userCapex, input.year1Benefit), capex: input.userCapex };
  }
  if (input.showPayback && input.bandPerKwp !== null && input.kwp !== null && input.year1Benefit !== null) {
    const capex = input.bandPerKwp * input.kwp;
    return { mode: 'bands', years: simplePayback(capex, input.year1Benefit), capex };
  }
  return { mode: 'hidden', years: null, capex: null };
}
