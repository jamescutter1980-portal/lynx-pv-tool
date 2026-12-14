import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { batteryCostGbp, batteryTriggered, batteryYear, batteryYearSaving, combinedSimplePayback, savingsCashflow, shiftDay, suggestCapacity, withinEfficiency } from '../src/battery';
import { typicalDayBalance, weightedOperatingDays } from '../src/balance';
import { projectCosts } from '../src/finance';
import { parsePvgis } from '../src/yield';

const warrington = JSON.parse(readFileSync(new URL('./fixtures/pvgis-warrington-1kwp.json', import.meta.url), 'utf8'));

const pattern = { daysPerWeek: 5, hourStart: 8, hourEnd: 18, weekendUsePercent: 0 };

describe('battery', () => {
  it('offers a battery only when export is over the threshold', () => {
    expect(batteryTriggered(25, 100, 0.25)).toBe(false);
    expect(batteryTriggered(25.01, 100, 0.25)).toBe(true);
    expect(batteryTriggered(24, 100, 0.25)).toBe(false);
    expect(batteryTriggered(10, 0, 0.25)).toBe(false);
  });

  it('rounds the suggested usable capacity to the step, minimum and cap', () => {
    expect(suggestCapacity(19.112 * 365, 5, 5, 200)).toBe(20);
    expect(suggestCapacity(2 * 365, 5, 5, 200)).toBe(5);
    expect(suggestCapacity(80 * 365, 5, 5, 50)).toBe(50);
    expect(suggestCapacity(12.4 * 365, 5, 5, 200)).toBe(10);
    expect(suggestCapacity(0, 5, 5, 200)).toBe(5);
  });

  it('keeps discharge within the charged energy and generation equal to on-site plus export', () => {
    const shift = shiftDay([0, 5, 0], [0, 1, 3], 10, 0.5);
    expect(shift.chargeKwh).toBeCloseTo(4, 6);
    expect(shift.dischargeKwh).toBeCloseTo(2, 6);
    expect(withinEfficiency(shift.dischargeKwh, shift.chargeKwh, 0.5)).toBe(true);
    const onSite = shift.directKwh + shift.dischargeKwh;
    const exported = shift.generationKwh - onSite;
    expect(onSite + exported).toBeCloseTo(shift.generationKwh, 6);
    const later = shiftDay([0, 5, 0, 4], [0, 1, 3, 0], 10, 0.5);
    expect(later.charge[3]).toBe(0);
    expect(withinEfficiency(later.dischargeKwh, later.chargeKwh, 0.5)).toBe(true);
  });

  it('leaves the solar-only split unchanged when the battery has no capacity', () => {
    const parsed = parsePvgis(warrington);
    const input = {
      monthlyGenerationKwh: (parsed?.monthly ?? []).map((value) => value * 18),
      annualGenerationKwh: (parsed?.eY ?? 0) * 18,
      annualLoadKwh: 20000,
      latitudeDeg: 53.39,
      pattern,
      baseLoadFraction: null,
      dayToDaySpread: 0.6,
    };
    const solar = typicalDayBalance(input);
    const days = weightedOperatingDays(input) ?? [];
    const idle = batteryYear(days, 0, 0.9);
    expect(idle.dischargeKwh).toBe(0);
    expect(idle.directKwh).toBeCloseTo(solar?.selfConsumedKwh ?? 0, 4);
    expect(idle.generationKwh - idle.directKwh).toBeCloseTo(solar?.exportedKwh ?? 0, 4);
    expect(idle.onSiteKwh + idle.exportKwh).toBeCloseTo(idle.generationKwh, 4);
  });

  it('adds the battery cost to the solar cost and divides by the year-1 saving', () => {
    expect(batteryCostGbp(20, 100)).toBe(2000);
    expect(combinedSimplePayback(10000, 2000, 3000)).toBeCloseTo(4, 6);
    expect(combinedSimplePayback(12960, 2000, 4000)).toBeCloseTo(14960 / 4000, 6);
    const year = batteryYear([{ generation: [0, 5, 0], load: [0, 1, 3], days: 1 }], 10, 0.5);
    const saving = batteryYearSaving(year, 0.28, 0.09);
    expect(saving.extra).toBeCloseTo(saving.withBattery - saving.pvYear1, 6);
    expect(year.onSiteKwh + year.exportKwh).toBeCloseTo(year.generationKwh, 6);
    expect(withinEfficiency(year.dischargeKwh, year.chargeKwh, 0.5)).toBe(true);
  });

  it('matches the solar cash flow before a battery cost is added', () => {
    const solar = projectCosts({
      annualKwh: 10000,
      kwp: 10,
      profileSelfKwh: 6000,
      profileExportKwh: 4000,
      selfPercent: null,
      importGbp: 0.28,
      exportGbp: 0.09,
      inflationPercent: 2,
      degradationPercent: 0.5,
      years: 25,
      omPerKwp: 12,
      bands: [],
      userCapex: 8000,
      carbonKgPerKwh: null,
      roofRates: { tileSlate: 800, trapezoidal: null, standingSeam: null, flat: null },
      roofPlanes: [{ kwp: 10, mount: 'pitched_tile' }],
    });
    const opening = solar.cashflow ? -solar.cashflow[0].cumulative : 0;
    const rebuilt = savingsCashflow({
      year1: solar.year1Saving ?? 0,
      opening,
      years: 25,
      degradationPercent: 0.5,
      inflationPercent: 2,
      annualOm: 12 * 10,
    });
    expect(rebuilt?.points[25].cumulative).toBeCloseTo(solar.cashflow?.[25].cumulative ?? 0, 4);
    expect(rebuilt?.breakevenYear).toBe(solar.breakevenYear);
  });
});
