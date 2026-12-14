import { projectCosts, type CostBand, type ProjectResult } from '../../core/src/finance';
import { PERCENT } from '../../core/src/math';
import type { PublicConfig } from './api';
import { formatGbp, formatNumber } from './format';
import { text, type CopyTree } from './i18n';
import { rateInPounds } from './model';
import type { ToolState } from './state';

export interface Economics {
  example: boolean;
  kwpPerM2: number | null;
  importPence: number | null;
  exportPence: number | null;
  selfPercent: number | null;
  inflationPercent: number | null;
  omPerKwp: number | null;
  degradationPercent: number | null;
  years: number | null;
  carbonKgPerKwh: number | null;
  carbonSource: string;
  carbonYear: string;
  bands: CostBand[];
  nearShadeNoneFactor?: number | null;
  profileDays?: number | null;
  profileStart?: number | null;
  profileEnd?: number | null;
  profileWeekend?: number | null;
  batteryExportShare?: number | null;
  batteryEfficiency?: number | null;
  batteryGbpPerKwh?: number | null;
  batteryStepKwh?: number | null;
  batteryMinKwh?: number | null;
  batteryCapKwh?: number | null;
  figuresNoteShort?: string;
  figuresNote?: string;
  checkedDates?: { cost: string; rates: string; carbon: string; pvgis: string; battery: string };
  journey?: Array<{ id: string; sentence: string; timing: string }>;
  exportShare?: number | null;
  batteryEnabled?: boolean;
}

export function economicsFrom(config: PublicConfig): Economics {
  const raw = config.economics;
  if (!raw) {
    return {
      example: false,
      kwpPerM2: null,
      importPence: null,
      exportPence: null,
      selfPercent: null,
      inflationPercent: null,
      omPerKwp: null,
      degradationPercent: null,
      years: null,
      carbonKgPerKwh: null,
      carbonSource: '',
      carbonYear: '',
      bands: [],
    };
  }
  return { ...raw, bands: raw.bands ?? [] };
}

function gbpFromPence(pence: number | null): number | null {
  return pence === null ? null : pence / PERCENT;
}

export function quoteCosts(
  config: PublicConfig,
  state: ToolState,
  annualKwh: number | null,
  kwp: number | null,
  profileSelfKwh: number | null,
  profileExportKwh: number | null,
): ProjectResult {
  const economics = economicsFrom(config);
  const visitorImport = rateInPounds(state.importRate, state.usePence);
  const visitorExport = state.exportRate.trim() === '' ? null : rateInPounds(state.exportRate, state.usePence);
  return projectCosts({
    annualKwh,
    kwp,
    profileSelfKwh,
    profileExportKwh,
    selfPercent: economics.selfPercent,
    importGbp: visitorImport ?? gbpFromPence(economics.importPence),
    exportGbp: visitorExport ?? gbpFromPence(economics.exportPence),
    inflationPercent: economics.inflationPercent,
    degradationPercent: economics.degradationPercent,
    years: economics.years,
    omPerKwp: economics.omPerKwp,
    bands: economics.bands,
    userCapex: state.userCapex.trim() === '' ? null : Number(state.userCapex),
    carbonKgPerKwh: economics.carbonKgPerKwh,
  });
}

export interface CostLines {
  capex: string | null;
  year1: string | null;
  payback: string | null;
  cumulative: string | null;
  breakeven: string | null;
  carbonAnnual: string | null;
  carbonLife: string | null;
  carbonSource: string;
  tariff: string[];
  hasCommercialFigures: boolean;
  showMoney: boolean;
  cumulativeLabel: string;
  cumulativeBasis: 'net' | 'gross' | 'none';
  gridLine: string | null;
  exclusions: string | null;
}

function rangeGbp(low: number | null, high: number | null): string | null {
  if (low === null || high === null) {
    return null;
  }
  if (Math.abs(low - high) < 1) {
    return formatGbp(low);
  }
  return `${formatGbp(low)} to ${formatGbp(high)}`;
}

function tonnes(kg: number): string {
  return `${formatNumber(kg / PERCENT / 10, 1)} t`;
}

export function browserEconomics(economics: Economics): Economics {
  return { ...economics, bands: [] };
}

/** True when a payload still carries the pounds-per-kWp rate table. */
export function containsRateTable(value: unknown): boolean {
  const encoded = JSON.stringify(value);
  return encoded.includes('lowPerKwp') || encoded.includes('highPerKwp');
}

function resultHasMoney(result: ProjectResult): boolean {
  return result.capexLow !== null || result.year1Saving !== null || result.cumulativeGross !== null || result.savingBasis !== 'none' || result.userPayback !== null || result.paybackLow !== null;
}

export function costLines(copy: CopyTree, economics: Economics, result: ProjectResult, state: ToolState): CostLines {
  const grossLabel = text(copy, 'costs.cumulativeGross');
  const netLabel = text(copy, 'costs.cumulativeShort');
  if (!resultHasMoney(result)) {
    const carbonAnnual = result.carbonAnnualKg === null ? null : tonnes(result.carbonAnnualKg);
    const carbonLife = result.carbonLifetimeKg === null ? null : tonnes(result.carbonLifetimeKg);
    return {
      capex: null,
      year1: null,
      payback: null,
      cumulative: null,
      breakeven: null,
      carbonAnnual,
      carbonLife,
      carbonSource: economics.carbonSource || economics.carbonYear,
      tariff: [],
      hasCommercialFigures: carbonAnnual !== null,
      showMoney: false,
      cumulativeLabel: grossLabel || netLabel,
      cumulativeBasis: 'none',
      gridLine: gridSentence(copy, result),
      exclusions: null,
    };
  }
  const capex = rangeGbp(result.capexLow, result.capexHigh);
  const year1 = result.year1Saving === null ? null : formatGbp(result.year1Saving);
  let payback: string | null = null;
  if (result.paybackLow !== null && result.paybackHigh !== null) {
    payback = Math.abs(result.paybackLow - result.paybackHigh) < 0.05
      ? `${formatNumber(result.paybackLow, 1)} years`
      : `${formatNumber(result.paybackLow, 1)} to ${formatNumber(result.paybackHigh, 1)} years`;
  }
  if (result.userPayback !== null) {
    const own = `${formatNumber(result.userPayback, 1)} years (${text(copy, 'costs.yourCost')})`;
    payback = payback ? `${payback}. ${own}` : own;
  }
  let cumulative: string | null = null;
  let cumulativeLabel = netLabel;
  if (result.savingBasis === 'net' && result.cumulativeNetLow !== null && result.cumulativeNetHigh !== null) {
    cumulative = rangeGbp(result.cumulativeNetLow, result.cumulativeNetHigh);
    cumulativeLabel = netLabel;
  } else if (result.savingBasis === 'gross' && result.cumulativeGross !== null) {
    cumulative = formatGbp(result.cumulativeGross);
    cumulativeLabel = grossLabel;
  }
  const breakeven = result.breakevenYear === null ? null : text(copy, 'costs.breakevenYear', { year: result.breakevenYear });
  const carbonAnnual = result.carbonAnnualKg === null ? null : tonnes(result.carbonAnnualKg);
  const carbonLife = result.carbonLifetimeKg === null ? null : tonnes(result.carbonLifetimeKg);
  const tariff: string[] = [];
  if (economics.example) {
    tariff.push(text(copy, 'costs.exampleBanner'));
  }
  if (result.split === 'setting' && economics.selfPercent !== null) {
    tariff.push(text(copy, 'costs.selfSetting', { value: formatNumber(economics.selfPercent, 0) }));
  } else if (result.split === 'profile') {
    const percent = economics.exportShare === null || economics.exportShare === undefined ? null : economics.exportShare * 100;
    tariff.push(percent === null ? text(copy, 'costs.selfProfile') : text(copy, 'energy.exportShare', { percent: formatNumber(percent, 0) }));
  }
  const visitorImport = state.importRate.trim() !== '';
  if (visitorImport) {
    const unit = state.usePence ? 'pence per kWh' : 'pounds per kWh';
    tariff.push(text(copy, 'costs.rateVisitor', { value: `${state.importRate.trim()} ${unit}` }));
  } else if (economics.importPence !== null) {
    tariff.push(text(copy, 'costs.rateSetting', { value: formatNumber(economics.importPence, 1) }));
  }
  if (economics.exportPence !== null && state.exportRate.trim() === '') {
    tariff.push(text(copy, 'costs.exportSetting', { value: formatNumber(economics.exportPence, 1) }));
  }
  if (economics.inflationPercent !== null) {
    tariff.push(text(copy, 'costs.inflationSetting', { value: formatNumber(economics.inflationPercent, 1) }));
  }
  if (economics.omPerKwp !== null) {
    tariff.push(text(copy, 'costs.omSetting', { value: formatNumber(economics.omPerKwp, 0) }));
  }
  if (economics.degradationPercent !== null) {
    tariff.push(text(copy, 'costs.degradationSetting', { value: formatNumber(economics.degradationPercent, 1) }));
  }
  if (economics.years !== null) {
    tariff.push(text(copy, 'costs.yearsSetting', { value: formatNumber(economics.years, 0) }));
  }
  const importUsed = statedRate(state.importRate, state.usePence, economics.importPence);
  const exportUsed = statedRate(state.exportRate, state.usePence, economics.exportPence);
  if (importUsed) tariff.push(text(copy, 'costs.ratesImport', { value: importUsed }));
  if (exportUsed) tariff.push(text(copy, 'costs.ratesExport', { value: exportUsed }));
  const gridLine = gridSentence(copy, result);
  const exclusions = capex ? text(copy, 'costs.exclusions') : null;
  return {
    capex,
    year1,
    payback,
    cumulative,
    breakeven,
    carbonAnnual,
    carbonLife,
    carbonSource: economics.carbonSource || economics.carbonYear,
    tariff,
    hasCommercialFigures: capex !== null || year1 !== null || cumulative !== null || carbonAnnual !== null,
    showMoney: capex !== null || year1 !== null || payback !== null || cumulative !== null,
    cumulativeLabel,
    cumulativeBasis: result.savingBasis,
    gridLine,
    exclusions,
  };
}

function statedRate(entered: string, usePence: boolean, fallbackPence: number | null): string | null {
  if (entered.trim() !== '') {
    return `${entered.trim()} ${usePence ? 'pence' : 'pounds'} per kWh`;
  }
  if (fallbackPence === null) return null;
  return `${formatNumber(fallbackPence, 0)} pence per kWh`;
}

function gridSentence(copy: CopyTree, result: ProjectResult): string | null {
  if (!result.gridApplies) return null;
  if (result.gridGbp === null) return text(copy, 'costs.gridPending');
  return text(copy, 'costs.gridSet', { amount: formatGbp(result.gridGbp) });
}
