import type { WeightedDay } from './balance';
import { simplePayback, type CashPoint } from './finance';
import { DAYS_IN_YEAR_NON_LEAP, EPSILON, ONE, PERCENT, ZERO } from './math';

export interface DayShift {
  generationKwh: number;
  directKwh: number;
  chargeKwh: number;
  dischargeKwh: number;
  charge: number[];
  discharge: number[];
}

/**
 * One day, one cycle. Surplus charges the battery until it has discharged.
 * Stored energy is the charge multiplied by the round-trip efficiency, and it
 * cannot exceed the usable capacity. Discharge only meets demand the panels
 * are not already covering.
 */
export function shiftDay(generation: number[], load: number[], capacityKwh: number, efficiency: number): DayShift {
  const steps = Math.min(generation.length, load.length);
  const charge = Array.from({ length: steps }, () => ZERO);
  const discharge = Array.from({ length: steps }, () => ZERO);
  let generationKwh = ZERO;
  let directKwh = ZERO;
  let chargeKwh = ZERO;
  let dischargeKwh = ZERO;
  let stored = ZERO;
  let cycled = false;
  const usable = capacityKwh > ZERO ? capacityKwh : ZERO;
  const roundTrip = efficiency > ZERO && efficiency <= ONE ? efficiency : ZERO;
  for (let hour = ZERO; hour < steps; hour += ONE) {
    const produced = generation[hour] > ZERO ? generation[hour] : ZERO;
    const demand = load[hour] > ZERO ? load[hour] : ZERO;
    generationKwh += produced;
    const usedNow = Math.min(produced, demand);
    directKwh += usedNow;
    const surplus = produced - usedNow;
    const unmet = demand - usedNow;
    if (!cycled && usable > stored && roundTrip > ZERO && surplus > ZERO) {
      const room = (usable - stored) / roundTrip;
      const take = Math.min(surplus, room);
      charge[hour] = take;
      chargeKwh += take;
      stored += take * roundTrip;
    }
    const give = Math.min(unmet, stored);
    if (give > ZERO) {
      discharge[hour] = give;
      dischargeKwh += give;
      stored -= give;
      cycled = true;
    }
  }
  return { generationKwh, directKwh, chargeKwh, dischargeKwh, charge, discharge };
}

export function exportShare(exportedKwh: number, generatedKwh: number): number | null {
  if (!(generatedKwh > ZERO)) return null;
  return exportedKwh / generatedKwh;
}

/** True when exported energy is strictly over the threshold share of generation. */
export function batteryTriggered(exportedKwh: number, generatedKwh: number, threshold: number): boolean {
  const share = exportShare(exportedKwh, generatedKwh);
  if (share === null) return false;
  return share > threshold;
}

/** Average daily export, rounded to the step, then held between the minimum and the cap. */
export function suggestCapacity(
  annualExportKwh: number,
  stepKwh: number,
  minimumKwh: number,
  capKwh: number,
  daysInYear: number = DAYS_IN_YEAR_NON_LEAP,
): number {
  const floor = minimumKwh > ZERO ? minimumKwh : ZERO;
  const cap = capKwh > ZERO ? capKwh : ZERO;
  const limited = (value: number) => (cap > ZERO && value > cap ? cap : value);
  if (!(stepKwh > ZERO) || !(daysInYear > ZERO)) {
    return limited(floor);
  }
  const daily = annualExportKwh > ZERO ? annualExportKwh / daysInYear : ZERO;
  let sized = Math.round(daily / stepKwh) * stepKwh;
  if (sized < floor) sized = floor;
  return limited(sized);
}

export interface BatteryYear {
  generationKwh: number;
  directKwh: number;
  chargeKwh: number;
  dischargeKwh: number;
  onSiteKwh: number;
  exportKwh: number;
}

export function batteryYear(days: WeightedDay[], capacityKwh: number, efficiency: number): BatteryYear {
  let generationKwh = ZERO;
  let directKwh = ZERO;
  let chargeKwh = ZERO;
  let dischargeKwh = ZERO;
  for (const day of days) {
    const shift = shiftDay(day.generation, day.load, capacityKwh, efficiency);
    generationKwh += shift.generationKwh * day.days;
    directKwh += shift.directKwh * day.days;
    chargeKwh += shift.chargeKwh * day.days;
    dischargeKwh += shift.dischargeKwh * day.days;
  }
  const onSiteKwh = directKwh + dischargeKwh;
  return {
    generationKwh,
    directKwh,
    chargeKwh,
    dischargeKwh,
    onSiteKwh,
    exportKwh: generationKwh - onSiteKwh,
  };
}

export function batteryYearSaving(year: BatteryYear, importGbp: number, exportGbp: number): { pvYear1: number; withBattery: number; extra: number } {
  const pvExport = year.generationKwh - year.directKwh;
  const pvYear1 = year.directKwh * importGbp + pvExport * exportGbp;
  const withBattery = year.onSiteKwh * importGbp + year.exportKwh * exportGbp;
  return { pvYear1, withBattery, extra: withBattery - pvYear1 };
}

export function batteryCostGbp(capacityKwh: number, gbpPerKwh: number): number {
  if (!(capacityKwh > ZERO) || gbpPerKwh < ZERO) return ZERO;
  return capacityKwh * gbpPerKwh;
}

export function combinedSimplePayback(pvCapex: number, batteryCost: number, year1: number): number | null {
  return simplePayback(pvCapex + batteryCost, year1);
}

/** Same year-by-year shape as the solar cash flow, from a year-1 saving and an opening cost. */
export function savingsCashflow(input: {
  year1: number;
  opening: number;
  years: number;
  degradationPercent: number;
  inflationPercent: number;
  annualOm: number;
}): { points: CashPoint[]; breakevenYear: number | null } | null {
  if (input.years < ONE || input.degradationPercent >= PERCENT) return null;
  const points: CashPoint[] = [{ year: ZERO, cumulative: -input.opening }];
  let running = -input.opening;
  let breakevenYear: number | null = null;
  const yearCount = Math.floor(input.years);
  for (let year = ONE; year <= yearCount; year += ONE) {
    const genScale = (ONE - input.degradationPercent / PERCENT) ** (year - ONE);
    const priceScale = (ONE + input.inflationPercent / PERCENT) ** (year - ONE);
    running += input.year1 * genScale * priceScale - input.annualOm * priceScale;
    points.push({ year, cumulative: running });
    if (breakevenYear === null && running >= ZERO) breakevenYear = year;
  }
  return { points, breakevenYear };
}

export function withinEfficiency(dischargeKwh: number, chargeKwh: number, efficiency: number): boolean {
  return dischargeKwh <= chargeKwh * efficiency + EPSILON;
}
