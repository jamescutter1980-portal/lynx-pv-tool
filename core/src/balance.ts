import {
  COOPER_DAY_OFFSET,
  COOPER_DECLINATION_DEG,
  DAYS_IN_MONTH_NON_LEAP,
  DAYS_IN_YEAR_NON_LEAP,
  DAYS_PER_WEEK,
  DEG_TO_RAD,
  HOURS_PER_DAY,
  MONTH_INDEX_DECEMBER,
  MONTH_INDEX_JUNE,
  MONTHS_PER_YEAR,
  NEG_ONE,
  ONE,
  PERCENT,
  PI,
  SOLAR_NOON_HOUR,
  TWO,
  ZERO,
} from './math';
import { scaleMonthlyToAnnual } from './yield';

export interface OperatingPattern {
  daysPerWeek: number;
  hourStart: number;
  hourEnd: number;
  weekendUsePercent: number;
}

export interface BalanceResult {
  method: 'typical-day-from-monthly' | 'fixed-export-share';
  selfConsumedKwh: number;
  exportedKwh: number;
  loadKwh: number;
  generationKwh: number;
  monthlyLoadKwh: number[];
  monthlyGenerationKwh: number[];
  summerDay: { generation: number[]; load: number[] };
  winterDay: { generation: number[]; load: number[] };
  baseLoadApplied: boolean;
  dayToDaySpread: number;
}

/**
 * A fixed share of annual generation is exported. The rest is used on site.
 * The share is an admin setting. It does not come from a day-by-day match.
 */
export function fixedExportSplit(generationKwh: number, exportShare: number): { selfConsumedKwh: number; exportedKwh: number } | null {
  if (!Number.isFinite(generationKwh) || generationKwh < ZERO) {
    return null;
  }
  if (!Number.isFinite(exportShare) || exportShare < ZERO || exportShare > ONE) {
    return null;
  }
  const exportedKwh = generationKwh * exportShare;
  return { selfConsumedKwh: generationKwh - exportedKwh, exportedKwh };
}

export function balanceSeries(generation: number[], load: number[]): { selfConsumed: number; exported: number } {
  let selfConsumed = ZERO;
  let exported = ZERO;
  const steps = Math.min(generation.length, load.length);
  for (let index = ZERO; index < steps; index += ONE) {
    const produced = generation[index];
    const demand = load[index];
    selfConsumed += Math.min(produced, demand);
    exported += Math.max(ZERO, produced - demand);
  }
  return { selfConsumed, exported };
}

export function operatingHourCount(start: number, end: number): number {
  if (end > start) {
    return end - start;
  }
  if (end < start) {
    return end + HOURS_PER_DAY - start;
  }
  return ZERO;
}

function hourIsOperating(hour: number, start: number, end: number): boolean {
  if (start === end) {
    return false;
  }
  if (end > start) {
    return hour >= start && hour < end;
  }
  return hour >= start || hour < end;
}

export function spreadDailyLoad(dailyKwh: number, start: number, end: number, baseLoadFraction: number | null): number[] {
  const hours = Array.from({ length: HOURS_PER_DAY }, () => ZERO);
  const operatingHours = operatingHourCount(start, end);
  if (dailyKwh <= ZERO || operatingHours === ZERO) {
    return hours;
  }
  let flexible = dailyKwh;
  if (baseLoadFraction !== null && baseLoadFraction > ZERO) {
    const base = dailyKwh * baseLoadFraction;
    const eachHour = base / HOURS_PER_DAY;
    for (let hour = ZERO; hour < HOURS_PER_DAY; hour += ONE) {
      hours[hour] = eachHour;
    }
    flexible = dailyKwh - base;
  }
  const eachOperating = flexible / operatingHours;
  for (let hour = ZERO; hour < HOURS_PER_DAY; hour += ONE) {
    if (hourIsOperating(hour, start, end)) {
      hours[hour] += eachOperating;
    }
  }
  return hours;
}

function declination(dayOfYear: number): number {
  return DEG_TO_RAD * COOPER_DECLINATION_DEG * Math.sin((TWO * PI * (dayOfYear + COOPER_DAY_OFFSET)) / DAYS_IN_YEAR_NON_LEAP);
}

function daylightWindow(latitudeDeg: number, dayOfYear: number): { start: number; end: number } {
  const latitude = latitudeDeg * DEG_TO_RAD;
  const decl = declination(dayOfYear);
  const cosHour = -Math.tan(latitude) * Math.tan(decl);
  if (cosHour <= NEG_ONE) {
    return { start: ZERO, end: HOURS_PER_DAY };
  }
  if (cosHour >= ONE) {
    return { start: ZERO, end: ZERO };
  }
  const halfDay = (Math.acos(cosHour) / PI) * SOLAR_NOON_HOUR;
  return { start: SOLAR_NOON_HOUR - halfDay, end: SOLAR_NOON_HOUR + halfDay };
}

function representativeDay(monthIndex: number): number {
  let day = ONE;
  for (let index = ZERO; index < monthIndex; index += ONE) {
    day += DAYS_IN_MONTH_NON_LEAP[index];
  }
  const mid = DAYS_IN_MONTH_NON_LEAP[monthIndex] / TWO;
  return day + Math.floor(mid);
}

/**
 * A day's generation as a half-cosine across the whole of daylight: nothing at
 * sunrise and sunset, most at solar noon, scaled to the day's total.
 */
function generationShape(latitudeDeg: number, dayOfYear: number, dailyKwh: number): number[] {
  const weights = Array.from({ length: HOURS_PER_DAY }, () => ZERO);
  const window = daylightWindow(latitudeDeg, dayOfYear);
  if (window.end <= window.start || dailyKwh <= ZERO) {
    return weights;
  }
  const span = window.end - window.start;
  for (let hour = ZERO; hour < HOURS_PER_DAY; hour += ONE) {
    const mid = hour + ONE / TWO;
    if (mid < window.start || mid > window.end) {
      continue;
    }
    const theta = (PI * (mid - SOLAR_NOON_HOUR)) / span;
    weights[hour] = Math.max(ZERO, Math.cos(theta));
  }
  const weightTotal = weights.reduce((sum, value) => sum + value, ZERO);
  if (weightTotal === ZERO) {
    return weights;
  }
  return weights.map((value) => (value / weightTotal) * dailyKwh);
}

/**
 * Days are not alike. Matching load against one average day overstates what is
 * used on site, because a bright day exports more and a dull day generates
 * less. With a spread set, half the days of a month are taken at (1 + spread)
 * of the month's average day and half at (1 - spread). The month's total does
 * not change. A spread that is unset or outside 0 to 1 is not applied.
 */
function usableSpread(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= ZERO || value > ONE) {
    return ZERO;
  }
  return value;
}

export interface DayBalanceInput {
  monthlyGenerationKwh: number[];
  annualGenerationKwh: number;
  annualLoadKwh: number;
  latitudeDeg: number;
  pattern: OperatingPattern;
  baseLoadFraction: number | null;
  dayToDaySpread?: number | null;
}

/** One weighted day from the same bright, dull, weekday and weekend split as the annual balance. */
export interface WeightedDay {
  generation: number[];
  load: number[];
  days: number;
}

export function typicalDayBalance(input: DayBalanceInput): BalanceResult | null {
  if (input.monthlyGenerationKwh.length !== MONTHS_PER_YEAR) {
    return null;
  }
  if (!Number.isFinite(input.latitudeDeg) || input.annualLoadKwh <= ZERO || input.annualGenerationKwh < ZERO) {
    return null;
  }
  const monthly = scaleMonthlyToAnnual(input.monthlyGenerationKwh, input.annualGenerationKwh);
  const operatingShare = input.pattern.daysPerWeek / DAYS_PER_WEEK;
  const reducedShare = ONE - operatingShare;
  const reducedFactor = input.pattern.daysPerWeek >= DAYS_PER_WEEK ? ZERO : input.pattern.weekendUsePercent / PERCENT;
  const weight = operatingShare + reducedShare * reducedFactor;
  if (weight <= ZERO) {
    return null;
  }
  const dailyOperating = input.annualLoadKwh / (DAYS_IN_YEAR_NON_LEAP * weight);
  const spread = usableSpread(input.dayToDaySpread);
  let selfConsumed = ZERO;
  let exported = ZERO;
  let load = ZERO;
  let generation = ZERO;
  const monthlyLoad: number[] = [];
  const monthlyGeneration: number[] = [];
  let summerDay: { generation: number[]; load: number[] } | null = null;
  let winterDay: { generation: number[]; load: number[] } | null = null;

  for (let month = ZERO; month < MONTHS_PER_YEAR; month += ONE) {
    const days = DAYS_IN_MONTH_NON_LEAP[month];
    const dailyGeneration = monthly[month] / days;
    const generated = generationShape(input.latitudeDeg, representativeDay(month), dailyGeneration);
    const operatingLoad = spreadDailyLoad(dailyOperating, input.pattern.hourStart, input.pattern.hourEnd, input.baseLoadFraction);
    const reducedLoad = spreadDailyLoad(dailyOperating * reducedFactor, input.pattern.hourStart, input.pattern.hourEnd, input.baseLoadFraction);
    const operatingDays = days * operatingShare;
    const reducedDays = days * reducedShare;
    const operatingDailyLoad = operatingLoad.reduce((sum, value) => sum + value, ZERO);
    const reducedDailyLoad = reducedLoad.reduce((sum, value) => sum + value, ZERO);
    const monthLoad = operatingDays * operatingDailyLoad + reducedDays * reducedDailyLoad;
    load += monthLoad;
    generation += days * dailyGeneration;
    monthlyLoad.push(monthLoad);
    monthlyGeneration.push(monthly[month]);
    const averageLoad = operatingLoad.map((value, hour) => operatingShare * value + reducedShare * reducedLoad[hour]);
    const snapshot = { generation: generated, load: averageLoad };
    if (month === MONTH_INDEX_JUNE) {
      summerDay = snapshot;
    }
    if (month === MONTH_INDEX_DECEMBER) {
      winterDay = snapshot;
    }
  }

  const samples = operatingSamples(input) ?? [];
  for (const sample of samples) {
    const step = balanceSeries(sample.generation, sample.load);
    selfConsumed += sample.days * step.selfConsumed;
    exported += sample.days * step.exported;
  }

  if (!summerDay || !winterDay) {
    return null;
  }

  return {
    method: 'typical-day-from-monthly',
    selfConsumedKwh: selfConsumed,
    exportedKwh: exported,
    loadKwh: load,
    generationKwh: generation,
    monthlyLoadKwh: monthlyLoad,
    monthlyGenerationKwh: monthlyGeneration,
    summerDay,
    winterDay,
    baseLoadApplied: input.baseLoadFraction !== null && input.baseLoadFraction > ZERO,
    dayToDaySpread: spread,
  };
}

/** The days behind the annual balance, so a battery can use the same profiles without changing that balance. */
export function weightedOperatingDays(input: DayBalanceInput): WeightedDay[] | null {
  return operatingSamples(input);
}

function operatingSamples(input: DayBalanceInput): WeightedDay[] | null {
  if (input.monthlyGenerationKwh.length !== MONTHS_PER_YEAR) {
    return null;
  }
  if (!Number.isFinite(input.latitudeDeg) || input.annualLoadKwh <= ZERO || input.annualGenerationKwh < ZERO) {
    return null;
  }
  const monthly = scaleMonthlyToAnnual(input.monthlyGenerationKwh, input.annualGenerationKwh);
  const operatingShare = input.pattern.daysPerWeek / DAYS_PER_WEEK;
  const reducedShare = ONE - operatingShare;
  const reducedFactor = input.pattern.daysPerWeek >= DAYS_PER_WEEK ? ZERO : input.pattern.weekendUsePercent / PERCENT;
  const weight = operatingShare + reducedShare * reducedFactor;
  if (weight <= ZERO) {
    return null;
  }
  const dailyOperating = input.annualLoadKwh / (DAYS_IN_YEAR_NON_LEAP * weight);
  const spread = usableSpread(input.dayToDaySpread);
  const dayFactors = spread > ZERO ? [ONE + spread, ONE - spread] : [ONE];
  const samples: WeightedDay[] = [];
  for (let month = ZERO; month < MONTHS_PER_YEAR; month += ONE) {
    const days = DAYS_IN_MONTH_NON_LEAP[month];
    const generated = generationShape(input.latitudeDeg, representativeDay(month), monthly[month] / days);
    const operatingLoad = spreadDailyLoad(dailyOperating, input.pattern.hourStart, input.pattern.hourEnd, input.baseLoadFraction);
    const reducedLoad = spreadDailyLoad(dailyOperating * reducedFactor, input.pattern.hourStart, input.pattern.hourEnd, input.baseLoadFraction);
    const operatingDays = days * operatingShare;
    const reducedDays = days * reducedShare;
    for (const factor of dayFactors) {
      const dayGeneration = generated.map((value) => value * factor);
      samples.push({ generation: dayGeneration, load: operatingLoad, days: operatingDays / dayFactors.length });
      samples.push({ generation: dayGeneration, load: reducedLoad, days: reducedDays / dayFactors.length });
    }
  }
  return samples;
}
