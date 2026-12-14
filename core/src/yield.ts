import { MAX_TRIM_STEPS, MONTHS_PER_YEAR, ONE, W_PER_KW, ZERO } from './math';

export type ShadeLevel = 'not_assessed' | 'little' | 'some' | 'significant';

export interface ShadeFactors {
  not_assessed: number | null;
  little: number | null;
  some: number | null;
  significant: number | null;
}

export interface AdjustedYield {
  kwh: number | null;
  factor: number | null;
  blocked: boolean;
}

export function applyNearShade(annualKwh: number, level: ShadeLevel, factors: ShadeFactors): AdjustedYield {
  const factor = factors[level];
  // An unknown factor is not a reason to hide the estimate. No adjustment is applied.
  if (factor === null || factor === undefined || !Number.isFinite(factor)) {
    return { kwh: annualKwh, factor: ONE, blocked: false };
  }
  return { kwh: annualKwh * factor, factor, blocked: false };
}

/** East and west halves added together. Year-to-year variation is left unset rather than combined. */
export function combineHalfYields(east: PvgisFixed, west: PvgisFixed): PvgisFixed {
  const monthly = east.monthly.length === MONTHS_PER_YEAR && west.monthly.length === MONTHS_PER_YEAR
    ? east.monthly.map((value, index) => value + west.monthly[index])
    : [];
  return {
    eY: east.eY + west.eY,
    sdY: null,
    monthly,
    radiationDb: east.radiationDb || west.radiationDb,
    yearMin: east.yearMin ?? west.yearMin,
    yearMax: east.yearMax ?? west.yearMax,
  };
}

export function specificYield(annualKwh: number, kwp: number): number | null {
  if (!Number.isFinite(annualKwh) || !Number.isFinite(kwp) || kwp <= ZERO) {
    return null;
  }
  return annualKwh / kwp;
}

export function withinRelative(actual: number, expected: number, tolerance: number): boolean {
  if (!Number.isFinite(actual) || !Number.isFinite(expected) || expected === ZERO) {
    return false;
  }
  return Math.abs(actual - expected) <= Math.abs(expected) * tolerance;
}

export interface PvgisFixed {
  eY: number;
  sdY: number | null;
  monthly: number[];
  radiationDb: string;
  yearMin: number | null;
  yearMax: number | null;
}

export function parsePvgis(data: unknown): PvgisFixed | null {
  if (!data || typeof data !== 'object') {
    return null;
  }
  const direct = data as {
    eY?: number;
    sdY?: number | null;
    monthly?: number[];
    radiationDb?: string;
    yearMin?: number | null;
    yearMax?: number | null;
  };
  if (typeof direct.eY === 'number' && Number.isFinite(direct.eY)) {
    const monthly = Array.isArray(direct.monthly) ? direct.monthly.filter((value) => typeof value === 'number' && Number.isFinite(value)) : [];
    return {
      eY: direct.eY,
      sdY: typeof direct.sdY === 'number' && Number.isFinite(direct.sdY) ? direct.sdY : null,
      monthly: monthly.length === MONTHS_PER_YEAR ? monthly : [],
      radiationDb: direct.radiationDb ?? '',
      yearMin: typeof direct.yearMin === 'number' ? direct.yearMin : null,
      yearMax: typeof direct.yearMax === 'number' ? direct.yearMax : null,
    };
  }
  const record = data as {
    inputs?: { meteo_data?: { radiation_db?: string; year_min?: number; year_max?: number } };
    outputs?: { totals?: { fixed?: { E_y?: number; SD_y?: number } }; monthly?: { fixed?: Array<{ month?: number; E_m?: number }> } };
  };
  const eY = record.outputs?.totals?.fixed?.E_y;
  if (typeof eY !== 'number' || !Number.isFinite(eY)) {
    return null;
  }
  const sdRaw = record.outputs?.totals?.fixed?.SD_y;
  const monthlyRows = record.outputs?.monthly?.fixed ?? [];
  const monthly: number[] = [];
  for (let month = ONE; month <= MONTHS_PER_YEAR; month += ONE) {
    const row = monthlyRows.find((item) => item.month === month);
    if (!row || typeof row.E_m !== 'number' || !Number.isFinite(row.E_m)) {
      return {
        eY,
        sdY: typeof sdRaw === 'number' && Number.isFinite(sdRaw) ? sdRaw : null,
        monthly: [],
        radiationDb: record.inputs?.meteo_data?.radiation_db ?? '',
        yearMin: typeof record.inputs?.meteo_data?.year_min === 'number' ? record.inputs.meteo_data.year_min : null,
        yearMax: typeof record.inputs?.meteo_data?.year_max === 'number' ? record.inputs.meteo_data.year_max : null,
      };
    }
    monthly.push(row.E_m);
  }
  return {
    eY,
    sdY: typeof sdRaw === 'number' && Number.isFinite(sdRaw) ? sdRaw : null,
    monthly,
    radiationDb: record.inputs?.meteo_data?.radiation_db ?? '',
    yearMin: typeof record.inputs?.meteo_data?.year_min === 'number' ? record.inputs.meteo_data.year_min : null,
    yearMax: typeof record.inputs?.meteo_data?.year_max === 'number' ? record.inputs.meteo_data.year_max : null,
  };
}

export function scaleMonthlyToAnnual(monthly: number[], annual: number): number[] {
  const sum = monthly.reduce((total, value) => total + value, ZERO);
  if (sum === ZERO || monthly.length === ZERO) {
    return monthly.map(() => ZERO);
  }
  const ratio = annual / sum;
  return monthly.map((value) => value * ratio);
}

export interface PlaneYield {
  id: string;
  kwp: number;
  specific: number;
  annualKwh: number;
}

/** Linear size hint only. The figure shown to the visitor must come from a fresh PVGIS call. */
export function kwpForDemand(currentKwp: number, annualGen: number, annualLoad: number, kMatch: number): number {
  if (currentKwp <= ZERO || annualGen <= ZERO || annualLoad <= ZERO || kMatch <= ZERO) {
    return currentKwp;
  }
  const target = annualLoad * kMatch;
  if (annualGen <= target) {
    return currentKwp;
  }
  return (currentKwp * target) / annualGen;
}

export function trimModulesToDemand(planes: PlaneYield[], annualLoad: number, kMatch: number, wattPeak: number): PlaneYield[] {
  const next = planes.map((plane) => ({ ...plane }));
  if (wattPeak <= ZERO || annualLoad <= ZERO) {
    return next;
  }
  const target = annualLoad * kMatch;
  const total = () => next.reduce((sum, plane) => sum + plane.annualKwh, ZERO);
  let guard = ZERO;
  while (total() > target && guard < MAX_TRIM_STEPS) {
    guard += ONE;
    const ranked = [...next].filter((plane) => plane.kwp > ZERO).sort((a, b) => a.specific - b.specific);
    const worst = ranked[ZERO];
    if (!worst) {
      break;
    }
    const moduleKwp = wattPeak / W_PER_KW;
    if (worst.kwp <= moduleKwp) {
      worst.kwp = ZERO;
      worst.annualKwh = ZERO;
      continue;
    }
    worst.kwp -= moduleKwp;
    worst.annualKwh = worst.specific * worst.kwp;
  }
  return next;
}
