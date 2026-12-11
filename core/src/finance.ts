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

export type RoofGroup = 'tileSlate' | 'trapezoidal' | 'standingSeam' | 'flat';

export interface RoofRates {
  tileSlate: number | null;
  trapezoidal: number | null;
  standingSeam: number | null;
  flat: number | null;
}

export interface RoofPlaneInput {
  kwp: number | null;
  mount: string;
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
  /** £/kWp by roof group. Missing groups fall back to the size bands. */
  roofRates?: RoofRates | null;
  roofPlanes?: RoofPlaneInput[] | null;
  /** Percent either side of a roof-type price. Empty means one figure. */
  roofSpreadPercent?: number | null;
  /** Extra £ for a system over the threshold. Empty means no figure. */
  gridConnectionGbp?: number | null;
  gridThresholdKwp?: number | null;
}

/** The tool's roof types, grouped for one price each. */
export function roofGroup(mount: string): RoofGroup | null {
  if (mount === 'pitched_tile' || mount === 'pitched_slate') return 'tileSlate';
  if (mount === 'pitched_metal') return 'trapezoidal';
  if (mount === 'pitched_standing_seam') return 'standingSeam';
  if (mount === 'flat_membrane' || mount === 'flat_concrete' || mount === 'flat_other') return 'flat';
  return null;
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
  /** True when the system is over the grid-connection threshold. */
  gridApplies: boolean;
  /** The extra £, when the system is over the threshold and an amount is set. */
  gridGbp: number | null;
  /** roof: a roof-type rate. band: the size-band fallback. */
  pricingBasis: 'roof' | 'band' | 'none';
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
    gridApplies: false,
    gridGbp: null,
    pricingBasis: 'none',
  };
}

function roofRate(rates: RoofRates | null | undefined, group: RoofGroup | null): number | null {
  if (!rates || !group) return null;
  const value = rates[group];
  return value !== null && value >= ZERO ? value : null;
}

/** One installation cost from roof-type rates, or null when the size bands should be used. */
export function roofInstallation(
  totalKwp: number,
  planes: RoofPlaneInput[],
  rates: RoofRates | null | undefined,
  spreadPercent: number | null | undefined,
): { low: number; high: number } | null {
  const labelled = planes.filter((plane) => roofGroup(plane.mount) !== null);
  if (labelled.length === ZERO || !rates) return null;
  const weighted = labelled.filter((plane) => plane.kwp !== null && plane.kwp > ZERO);
  const source = weighted.length > ZERO ? weighted : labelled;
  const groups = source.map((plane) => roofGroup(plane.mount));
  if (groups.some((group) => roofRate(rates, group) === null)) return null;
  let base = ZERO;
  if (new Set(groups).size === ONE) {
    const rate = roofRate(rates, groups[ZERO] ?? null);
    if (rate === null) return null;
    base = totalKwp * rate;
  } else {
    let sumKwp = ZERO;
    let sumCost = ZERO;
    for (const plane of source) {
      const rate = roofRate(rates, roofGroup(plane.mount));
      if (rate === null || plane.kwp === null) return null;
      sumKwp += plane.kwp;
      sumCost += plane.kwp * rate;
    }
    if (sumKwp <= ZERO) return null;
    base = sumCost * (totalKwp / sumKwp);
  }
  const spread = spreadPercent !== null && spreadPercent !== undefined && spreadPercent > ZERO ? spreadPercent / PERCENT : ZERO;
  const low = base * (ONE - spread);
  const high = base * (ONE + spread);
  return low <= high ? { low, high } : { low: high, high: low };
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
    gridApplies: false,
    gridGbp: null,
    pricingBasis: 'none',
  };
  const kwp = input.kwp !== null && input.kwp > ZERO ? input.kwp : null;
  const annual = input.annualKwh !== null && input.annualKwh > ZERO ? input.annualKwh : null;
  const band = kwp === null ? null : bandForSize(kwp, input.bands);
  const perKwp = band ? priced(band.lowPerKwp, band.highPerKwp) : null;
  if (kwp !== null && perKwp) {
    empty.capexLow = perKwp.low * kwp;
    empty.capexHigh = perKwp.high * kwp;
    empty.pricingBasis = 'band';
  }
  if (kwp !== null) {
    const fromRoof = roofInstallation(kwp, input.roofPlanes ?? [], input.roofRates, input.roofSpreadPercent);
    if (fromRoof) {
      empty.capexLow = fromRoof.low;
      empty.capexHigh = fromRoof.high;
      empty.pricingBasis = 'roof';
    }
  }
  const threshold = input.gridThresholdKwp ?? null;
  const applies = kwp !== null && threshold !== null && kwp > threshold;
  const quotedGrid = input.gridConnectionGbp ?? null;
  empty.gridApplies = applies;
  empty.gridGbp = applies && quotedGrid !== null && quotedGrid >= ZERO ? quotedGrid : null;
  const gridExtra = empty.gridGbp ?? ZERO;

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
      empty.paybackLow = simplePayback(empty.capexLow + gridExtra, empty.year1Saving);
    }
    if (empty.capexHigh !== null) {
      empty.paybackHigh = simplePayback(empty.capexHigh + gridExtra, empty.year1Saving);
    }
    if (input.userCapex !== null && input.userCapex > ZERO) {
      empty.userPayback = simplePayback(input.userCapex + gridExtra, empty.year1Saving);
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
    empty.cumulativeNetLow = grossTotal - input.userCapex - gridExtra;
    empty.cumulativeNetHigh = grossTotal - input.userCapex - gridExtra;
    empty.cumulativeNet = grossTotal - input.userCapex - gridExtra;
    empty.savingBasis = 'net';
  } else if (empty.capexLow !== null && empty.capexHigh !== null) {
    const netOfHigh = grossTotal - empty.capexHigh - gridExtra;
    const netOfLow = grossTotal - empty.capexLow - gridExtra;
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
  const opening = capexMid + gridExtra;
  const cashflow: CashPoint[] = [{ year: ZERO, cumulative: -opening }];
  let running = -opening;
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
