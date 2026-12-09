import { ONE, PERCENT, TWO, ZERO } from './math';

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

export interface CostBand {
  id: string;
  min: number | null;
  max: number | null;
  minInclusive: boolean;
  maxInclusive: boolean;
  lowPerKwp: number | null;
  highPerKwp: number | null;
}

export interface ProjectInput {
  annualKwh: number | null;
  kwp: number | null;
  profileSelfKwh: number | null;
  profileExportKwh: number | null;
  selfPercent: number | null;
  importGbp: number | null;
  exportGbp: number | null;
  inflationPercent: number | null;
  degradationPercent: number | null;
  years: number | null;
  omPerKwp: number | null;
  bands: CostBand[];
  userCapex: number | null;
  carbonKgPerKwh: number | null;
}

export interface CashPoint {
  year: number;
  cumulative: number;
}

export interface ProjectResult {
  capexLow: number | null;
  capexHigh: number | null;
  year1Saving: number | null;
  paybackLow: number | null;
  paybackHigh: number | null;
  userPayback: number | null;
  cumulativeNet: number | null;
  cashflow: CashPoint[] | null;
  breakevenYear: number | null;
  carbonAnnualKg: number | null;
  carbonLifetimeKg: number | null;
  selfKwh: number | null;
  exportKwh: number | null;
  split: 'profile' | 'setting' | 'none';
  /** Sum of yearly benefit after operation and maintenance, before installation cost. */
  cumulativeGross: number | null;
  /** Net of installation cost. A range when the installed cost is a range. */
  cumulativeNetLow: number | null;
  cumulativeNetHigh: number | null;
  /** net: installation cost taken off. gross: no installation cost was known. */
  savingBasis: 'net' | 'gross' | 'none';
}

export function blankProject(): ProjectResult {
  return {
    capexLow: null,
    capexHigh: null,
    year1Saving: null,
    paybackLow: null,
    paybackHigh: null,
    userPayback: null,
    cumulativeNet: null,
    cashflow: null,
    breakevenYear: null,
    carbonAnnualKg: null,
    carbonLifetimeKg: null,
    selfKwh: null,
    exportKwh: null,
    split: 'none',
    cumulativeGross: null,
    cumulativeNetLow: null,
    cumulativeNetHigh: null,
    savingBasis: 'none',
  };
}

export function bandForSize(kwp: number, bands: CostBand[]): CostBand | null {
  for (const band of bands) {
    const aboveMin = band.min === null || (band.minInclusive ? kwp >= band.min : kwp > band.min);
    const belowMax = band.max === null || (band.maxInclusive ? kwp <= band.max : kwp < band.max);
    if (aboveMin && belowMax) {
      return band;
    }
  }
  return null;
}

function priced(low: number | null, high: number | null): { low: number; high: number } | null {
  if (low === null && high === null) {
    return null;
  }
  const nextLow = low ?? high;
  const nextHigh = high ?? low;
  if (nextLow === null || nextHigh === null || nextLow < ZERO || nextHigh < ZERO) {
    return null;
  }
  return nextLow <= nextHigh ? { low: nextLow, high: nextHigh } : { low: nextHigh, high: nextLow };
}

/**
 * Indicative costs. Missing prices stay null. A missing price is never treated as zero.
 * Year 1 is undegraded. Later years apply degradation to generation and inflation to prices and O&M.
 * The cash-flow series starts at the midpoint of the capex range.
 * The multi-year total is a gross saving until an installed cost is known, and a net saving once that cost is taken off.
 * When a modelled self-consumption split is supplied it is used in place of a fixed percentage.
 */
export function projectCosts(input: ProjectInput): ProjectResult {
  const empty: ProjectResult = {
    capexLow: null,
    capexHigh: null,
    year1Saving: null,
    paybackLow: null,
    paybackHigh: null,
    userPayback: null,
    cumulativeNet: null,
    cashflow: null,
    breakevenYear: null,
    carbonAnnualKg: null,
    carbonLifetimeKg: null,
    selfKwh: null,
    exportKwh: null,
    split: 'none',
    cumulativeGross: null,
    cumulativeNetLow: null,
    cumulativeNetHigh: null,
    savingBasis: 'none',
  };
  const kwp = input.kwp !== null && input.kwp > ZERO ? input.kwp : null;
  const annual = input.annualKwh !== null && input.annualKwh > ZERO ? input.annualKwh : null;
  const band = kwp === null ? null : bandForSize(kwp, input.bands);
  const perKwp = band ? priced(band.lowPerKwp, band.highPerKwp) : null;
  if (kwp !== null && perKwp) {
    empty.capexLow = perKwp.low * kwp;
    empty.capexHigh = perKwp.high * kwp;
  }

  let selfKwh: number | null = null;
  let exportKwh: number | null = null;
  // The modelled split is the figure the page already shows. A fixed percentage is only a fallback.
  if (input.profileSelfKwh !== null && input.profileExportKwh !== null && annual !== null) {
    selfKwh = input.profileSelfKwh;
    exportKwh = input.profileExportKwh;
    empty.split = 'profile';
  } else if (input.selfPercent !== null && annual !== null && input.selfPercent >= ZERO && input.selfPercent <= PERCENT) {
    selfKwh = annual * (input.selfPercent / PERCENT);
    exportKwh = annual - selfKwh;
    empty.split = 'setting';
  }
  empty.selfKwh = selfKwh;
  empty.exportKwh = exportKwh;

  const importKnown = input.importGbp !== null && (selfKwh === null || selfKwh === ZERO || input.importGbp >= ZERO);
  const exportKnown = input.exportGbp !== null || exportKwh === ZERO;
  if (selfKwh !== null && exportKwh !== null && input.importGbp !== null && exportKnown && importKnown) {
    const exportRate = exportKwh === ZERO ? ZERO : (input.exportGbp as number);
    empty.year1Saving = selfKwh * input.importGbp + exportKwh * exportRate;
  }

  if (empty.year1Saving !== null && empty.year1Saving > ZERO) {
    if (empty.capexLow !== null) {
      empty.paybackLow = simplePayback(empty.capexLow, empty.year1Saving);
    }
    if (empty.capexHigh !== null) {
      empty.paybackHigh = simplePayback(empty.capexHigh, empty.year1Saving);
    }
    if (input.userCapex !== null && input.userCapex > ZERO) {
      empty.userPayback = simplePayback(input.userCapex, empty.year1Saving);
    }
  }

  if (annual !== null && input.carbonKgPerKwh !== null && input.carbonKgPerKwh >= ZERO) {
    empty.carbonAnnualKg = annual * input.carbonKgPerKwh;
  }

  const years = input.years !== null && input.years >= ONE ? Math.floor(input.years) : null;
  if (
    annual !== null &&
    input.carbonKgPerKwh !== null &&
    input.carbonKgPerKwh >= ZERO &&
    years !== null &&
    input.degradationPercent !== null &&
    input.degradationPercent < PERCENT
  ) {
    let lifetimeKwh = ZERO;
    for (let year = ONE; year <= years; year += ONE) {
      lifetimeKwh += annual * (ONE - input.degradationPercent / PERCENT) ** (year - ONE);
    }
    empty.carbonLifetimeKg = lifetimeKwh * input.carbonKgPerKwh;
  }

  const canProject =
    years !== null &&
    annual !== null &&
    selfKwh !== null &&
    exportKwh !== null &&
    input.importGbp !== null &&
    exportKnown &&
    input.inflationPercent !== null &&
    input.degradationPercent !== null &&
    input.omPerKwp !== null &&
    kwp !== null &&
    input.degradationPercent < PERCENT;

  if (!canProject || years === null || selfKwh === null || exportKwh === null || input.importGbp === null || input.inflationPercent === null || input.degradationPercent === null || input.omPerKwp === null || kwp === null) {
    return empty;
  }

  const exportRate = exportKwh === ZERO ? ZERO : (input.exportGbp as number);
  const yearNet: number[] = [];
  let grossTotal = ZERO;
  for (let year = ONE; year <= years; year += ONE) {
    const genScale = (ONE - input.degradationPercent / PERCENT) ** (year - ONE);
    const priceScale = (ONE + input.inflationPercent / PERCENT) ** (year - ONE);
    const gross = (selfKwh * input.importGbp + exportKwh * exportRate) * genScale * priceScale;
    const om = input.omPerKwp * kwp * priceScale;
    const net = gross - om;
    yearNet.push(net);
    grossTotal += net;
  }
  empty.cumulativeGross = grossTotal;
  if (input.userCapex !== null && input.userCapex > ZERO) {
    empty.cumulativeNetLow = grossTotal - input.userCapex;
    empty.cumulativeNetHigh = grossTotal - input.userCapex;
    empty.cumulativeNet = grossTotal - input.userCapex;
    empty.savingBasis = 'net';
  } else if (empty.capexLow !== null && empty.capexHigh !== null) {
    const netOfHigh = grossTotal - empty.capexHigh;
    const netOfLow = grossTotal - empty.capexLow;
    empty.cumulativeNetLow = netOfHigh <= netOfLow ? netOfHigh : netOfLow;
    empty.cumulativeNetHigh = netOfHigh <= netOfLow ? netOfLow : netOfHigh;
    empty.cumulativeNet = null;
    empty.savingBasis = 'net';
  } else {
    empty.savingBasis = 'gross';
    empty.cumulativeNet = null;
  }

  const capexMid = empty.capexLow !== null && empty.capexHigh !== null ? (empty.capexLow + empty.capexHigh) / TWO : null;
  if (capexMid === null) {
    return empty;
  }
  const cashflow: CashPoint[] = [{ year: ZERO, cumulative: -capexMid }];
  let running = -capexMid;
  let breakeven: number | null = null;
  yearNet.forEach((net, index) => {
    running += net;
    const year = index + ONE;
    cashflow.push({ year, cumulative: running });
    if (breakeven === null && running >= ZERO) {
      breakeven = year;
    }
  });
  empty.cashflow = cashflow;
  empty.breakevenYear = breakeven;
  return empty;
}
