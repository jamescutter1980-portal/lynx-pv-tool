import { numberFrom, type AssumptionsFile } from '../../core/src/assumptions';
import {
  batteryCostGbp,
  batteryTriggered,
  batteryYear,
  batteryYearSaving,
  combinedSimplePayback,
  savingsCashflow,
  shiftDay,
  suggestCapacity,
  type BatteryYear,
} from '../../core/src/battery';
import { weightedOperatingDays, type DayBalanceInput, type OperatingPattern } from '../../core/src/balance';
import type { ProjectResult } from '../../core/src/finance';
import type { Economics } from './money';

export interface BatterySettings {
  threshold: number;
  efficiency: number;
  gbpPerKwh: number;
  stepKwh: number;
  minKwh: number;
  capKwh: number;
}

export function batterySettings(economics: Economics): BatterySettings {
  return {
    threshold: economics.batteryExportShare ?? 0.25,
    efficiency: economics.batteryEfficiency ?? 0.9,
    gbpPerKwh: economics.batteryGbpPerKwh ?? 100,
    stepKwh: economics.batteryStepKwh ?? 5,
    minKwh: economics.batteryMinKwh ?? 5,
    capKwh: economics.batteryCapKwh ?? 200,
  };
}

export function batteryOffer(exportedKwh: number, generatedKwh: number, settings: BatterySettings): { triggered: boolean; suggestedKwh: number; share: number } {
  const share = generatedKwh > 0 ? exportedKwh / generatedKwh : 0;
  return {
    triggered: batteryTriggered(exportedKwh, generatedKwh, settings.threshold),
    suggestedKwh: suggestCapacity(exportedKwh, settings.stepKwh, settings.minKwh, settings.capKwh),
    share,
  };
}

export function chosenCapacity(typed: string, suggestedKwh: number, capKwh: number): number {
  const value = Number(typed);
  if (typed.trim() === '' || !Number.isFinite(value) || value <= 0) return suggestedKwh;
  return capKwh > 0 ? Math.min(value, capKwh) : value;
}

export interface BatteryScenario {
  capacityKwh: number;
  year: BatteryYear;
  pvYear1: number;
  withBattery: number;
  extra: number;
  batteryCost: number;
  capexLow: number | null;
  capexHigh: number | null;
  paybackLow: number | null;
  paybackHigh: number | null;
  cashflow: Array<{ year: number; cumulative: number }> | null;
  breakevenYear: number | null;
  summer: { charge: number[]; discharge: number[] };
  winter: { charge: number[]; discharge: number[] };
}

export function buildBatteryScenario(input: {
  days: DayBalanceInput;
  summer: { generation: number[]; load: number[] };
  winter: { generation: number[]; load: number[] };
  capacityKwh: number;
  settings: BatterySettings;
  importGbp: number;
  exportGbp: number;
  money: ProjectResult;
  kwp: number | null;
  economics: Economics;
}): BatteryScenario | null {
  const samples = weightedOperatingDays(input.days);
  if (!samples) return null;
  const year = batteryYear(samples, input.capacityKwh, input.settings.efficiency);
  const saving = batteryYearSaving(year, input.importGbp, input.exportGbp);
  const batteryCost = batteryCostGbp(input.capacityKwh, input.settings.gbpPerKwh);
  const grid = input.money.gridGbp ?? 0;
  const capexLow = input.money.capexLow === null ? null : input.money.capexLow + batteryCost;
  const capexHigh = input.money.capexHigh === null ? null : input.money.capexHigh + batteryCost;
  const paybackLow = input.money.capexLow === null ? null : combinedSimplePayback(input.money.capexLow + grid, batteryCost, saving.withBattery);
  const paybackHigh = input.money.capexHigh === null ? null : combinedSimplePayback(input.money.capexHigh + grid, batteryCost, saving.withBattery);
  let cashflow: BatteryScenario['cashflow'] = null;
  let breakevenYear: number | null = null;
  const opening = input.money.cashflow && input.money.cashflow.length > 0 ? -input.money.cashflow[0].cumulative : null;
  if (
    opening !== null &&
    input.kwp !== null &&
    input.economics.degradationPercent !== null &&
    input.economics.inflationPercent !== null &&
    input.economics.omPerKwp !== null &&
    input.economics.years !== null
  ) {
    const series = savingsCashflow({
      year1: saving.withBattery,
      opening: opening + batteryCost,
      years: input.economics.years,
      degradationPercent: input.economics.degradationPercent,
      inflationPercent: input.economics.inflationPercent,
      annualOm: input.economics.omPerKwp * input.kwp,
    });
    cashflow = series?.points ?? null;
    breakevenYear = series?.breakevenYear ?? null;
  }
  const summer = shiftDay(input.summer.generation, input.summer.load, input.capacityKwh, input.settings.efficiency);
  const winter = shiftDay(input.winter.generation, input.winter.load, input.capacityKwh, input.settings.efficiency);
  return {
    capacityKwh: input.capacityKwh,
    year,
    pvYear1: saving.pvYear1,
    withBattery: saving.withBattery,
    extra: saving.extra,
    batteryCost,
    capexLow,
    capexHigh,
    paybackLow,
    paybackHigh,
    cashflow,
    breakevenYear,
    summer: { charge: summer.charge, discharge: summer.discharge },
    winter: { charge: winter.charge, discharge: winter.discharge },
  };
}

export function dayBalanceInput(
  balance: { monthlyGenerationKwh: number[]; generationKwh: number; loadKwh: number },
  latitude: number,
  pattern: OperatingPattern,
  assumptions: AssumptionsFile,
): DayBalanceInput {
  return {
    monthlyGenerationKwh: balance.monthlyGenerationKwh,
    annualGenerationKwh: balance.generationKwh,
    annualLoadKwh: balance.loadKwh,
    latitudeDeg: latitude,
    pattern,
    baseLoadFraction: numberFrom(assumptions, 'profile.baseLoadFraction'),
    dayToDaySpread: numberFrom(assumptions, 'profile.dayToDaySpread'),
  };
}
