import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { assess } from '../src/assess';
import { assumptionLines } from '../src/presentation';
import { numberFrom, type AssumptionsFile } from '../src/assumptions';
import { spreadDailyLoad, balanceSeries, typicalDayBalance } from '../src/balance';
import { rateConfidence } from '../src/confidence';
import { bandForSize, escalated, projectCosts, resolvePayback, yearOne, type CostBand } from '../src/finance';
import { compassToPvgis, describeArea, fromLocalMetres, insetPolygon, planAreaM2, pvgisToCompass, ringSelfIntersects, slopeAreaM2 } from '../src/geometry';
import { layoutModules } from '../src/layout';
import { HALF_TURN_DEG, ZERO } from '../src/math';
import { applyNearShade, kwpForDemand, parsePvgis, specificYield, trimModulesToDemand, withinRelative } from '../src/yield';

const assumptions = JSON.parse(readFileSync(new URL('../../lynx-pv-tool/config/assumptions.json', import.meta.url), 'utf8')) as AssumptionsFile;
const warrington = JSON.parse(readFileSync(new URL('./fixtures/pvgis-warrington-1kwp.json', import.meta.url), 'utf8'));

describe('azimuth', () => {
  it('converts compass bearings into the PVGIS convention', () => {
    expect(compassToPvgis(HALF_TURN_DEG)).toBe(ZERO);
    expect(compassToPvgis(90)).toBe(-90);
    expect(compassToPvgis(270)).toBe(90);
    expect(compassToPvgis(0)).toBe(180);
    expect(pvgisToCompass(0)).toBe(180);
  });
});

describe('geometry', () => {
  it('reports sloped area and leaves usable area unconfirmed when the setback is null', () => {
    expect(slopeAreaM2(100, 60)).toBeCloseTo(200, 5);
    const area = describeArea(null, 100, 60, null);
    expect(area.planM2).toBe(100);
    expect(area.slopeM2).toBeCloseTo(200, 5);
    expect(area.usableM2).toBeNull();
    expect(area.allowance).toBe('none');
  });

  it('insets a traced outline by the edge setback and collapses a roof that cannot take it', () => {
    const origin: [number, number] = [-2.59, 53.39];
    const corners = (points: Array<[number, number]>) => points.map(([x, y]) => fromLocalMetres(x, y, origin[0], origin[1]));
    const square = insetPolygon(corners([[0, 0], [10, 0], [10, 10], [0, 10]]), 0.5);
    expect(square.status).toBe('applied');
    expect(square.areaM2).toBeGreaterThan(80);
    expect(square.areaM2).toBeLessThan(82);
    const tooSmall = insetPolygon(corners([[0, 0], [0.8, 0], [0.8, 0.8], [0, 0.8]]), 0.5);
    expect(tooSmall.status).toBe('collapsed');
    expect(tooSmall.areaM2).toBe(0);
    const concave = insetPolygon(corners([[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]]), 0.5);
    expect(concave.status).toBe('applied');
    expect(concave.areaM2).toBeGreaterThan(0);
    expect(concave.areaM2).toBeLessThan(planAreaM2(corners([[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]])));
    expect(ringSelfIntersects(concave.ring)).toBe(false);
  });

  it('measures a local rectangle close to its metric area', () => {
    const origin: [number, number] = [-2.59, 53.39];
    const width = 40;
    const height = 25;
    const ring = [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ].map(([x, y]) => fromLocalMetres(x, y, origin[0], origin[1]));
    const area = planAreaM2(ring);
    expect(area).toBeGreaterThan(width * height * 0.98);
    expect(area).toBeLessThan(width * height * 1.02);
  });

  it('detects a self-intersection', () => {
    const bowtie: Array<[number, number]> = [
      [-2.6, 53.39],
      [-2.59, 53.391],
      [-2.6, 53.391],
      [-2.59, 53.39],
    ];
    expect(ringSelfIntersects(bowtie)).toBe(true);
    const square: Array<[number, number]> = [
      [-2.6, 53.39],
      [-2.59, 53.39],
      [-2.59, 53.391],
      [-2.6, 53.391],
    ];
    expect(ringSelfIntersects(square)).toBe(false);
  });
});

describe('layout', () => {
  it('does not invent a module count when the module is unset', () => {
    const result = layoutModules([[-2.6, 53.39], [-2.59, 53.39], [-2.59, 53.391]], [], 180, null, 20000);
    expect(result.status).toBe('module_unconfigured');
    expect(result.count).toBeNull();
  });

  it('packs a known rectangle when a module size is supplied', () => {
    const origin: [number, number] = [-2.59, 53.39];
    const ring = [
      [0, 0],
      [20, 0],
      [20, 10],
      [0, 10],
    ].map(([x, y]) => fromLocalMetres(x, y, origin[0], origin[1]));
    const started = Date.now();
    const result = layoutModules(ring, [], 0, { widthM: 2, heightM: 1, wattPeak: 400, gapXM: 0, gapYM: 0 }, 20000);
    expect(Date.now() - started).toBeLessThan(300);
    expect(result.status).toBe('ok');
    expect(result.count).toBe(100);
    expect(result.kwp).toBeCloseTo(40, 5);
    expect(result.gapsLabel).toBe('none');
  });
});

describe('PVGIS fixture', () => {
  it('parses the recorded Warrington response and does not apply a hidden factor', () => {
    const parsed = parsePvgis(warrington);
    expect(parsed).not.toBeNull();
    expect(parsed?.radiationDb).toBe('PVGIS-SARAH3');
    expect(parsed?.yearMin).toBe(2005);
    expect(parsed?.yearMax).toBe(2023);
    const shaded = applyNearShade(parsed?.eY ?? 0, 'not_assessed', {
      not_assessed: 1,
      little: null,
      some: null,
      significant: null,
    });
    expect(shaded.blocked).toBe(false);
    expect(withinRelative(shaded.kwh ?? 0, 937.49, 0.005)).toBe(true);
    expect(specificYield(shaded.kwh ?? 0, 1)).toBeCloseTo(937.49, 2);
    expect(parsed?.sdY).toBeCloseTo(27.94, 2);
  });

  it('does not hide the yield when a near-shading factor is still unset', () => {
    const shaded = applyNearShade(937.49, 'little', {
      not_assessed: 1,
      little: null,
      some: null,
      significant: null,
    });
    expect(shaded.blocked).toBe(false);
    expect(shaded.kwh).toBeCloseTo(937.49, 2);
  });

  it('rejects a body that is not a PVGIS success', () => {
    expect(parsePvgis({ error: true })).toBeNull();
    expect(parsePvgis(null)).toBeNull();
  });
});

describe('energy balance', () => {
  it('matches a hand-worked 24 hour series', () => {
    const generation = Array.from({ length: 24 }, () => 0);
    const load = Array.from({ length: 24 }, () => 0);
    generation[10] = 2;
    generation[11] = 2;
    generation[12] = 2;
    for (let hour = 9; hour < 17; hour += 1) {
      load[hour] = 1;
    }
    const result = balanceSeries(generation, load);
    expect(result.selfConsumed).toBe(3);
    expect(result.exported).toBe(3);
  });

  it('spreads load only across the hours the visitor entered when base load is unset', () => {
    const hours = spreadDailyLoad(80, 9, 17, null);
    expect(hours.reduce((sum, value) => sum + value, 0)).toBeCloseTo(80, 5);
    expect(hours[8]).toBe(0);
    expect(hours[9]).toBeCloseTo(10, 5);
    expect(hours[16]).toBeCloseTo(10, 5);
    expect(hours[17]).toBe(0);
  });

  it('keeps the PVGIS annual total and labels the synthetic profile', () => {
    const parsed = parsePvgis(warrington);
    const result = typicalDayBalance({
      monthlyGenerationKwh: parsed?.monthly ?? [],
      annualGenerationKwh: parsed?.eY ?? 0,
      annualLoadKwh: 20000,
      latitudeDeg: 53.39,
      pattern: { daysPerWeek: 5, hourStart: 8, hourEnd: 18, weekendUsePercent: 0 },
      baseLoadFraction: null,
    });
    expect(result).not.toBeNull();
    expect(result?.method).toBe('typical-day-from-monthly');
    expect(result?.baseLoadApplied).toBe(false);
    expect(withinRelative(result?.generationKwh ?? 0, 937.49, 0.005)).toBe(true);
    expect(result?.loadKwh).toBeCloseTo(20000, 0);
    expect((result?.selfConsumedKwh ?? 0) + (result?.exportedKwh ?? 0)).toBeCloseTo(result?.generationKwh ?? 0, 1);
    expect(result?.selfConsumedKwh).toBeGreaterThan(0);
    expect(result?.exportedKwh).toBeGreaterThan(0);
  });

  it('spreads a day of generation across the whole of daylight', () => {
    const parsed = parsePvgis(warrington);
    const result = typicalDayBalance({
      monthlyGenerationKwh: parsed?.monthly ?? [],
      annualGenerationKwh: parsed?.eY ?? 0,
      annualLoadKwh: 20000,
      latitudeDeg: 53.39,
      pattern: { daysPerWeek: 5, hourStart: 8, hourEnd: 18, weekendUsePercent: 0 },
      baseLoadFraction: null,
    });
    const litHours = (day: number[]) => day.filter((value) => value > 0).length;
    // At 53.39 N there are about 16.7 hours of daylight in mid June and about 7.3 in mid December.
    expect(litHours(result?.summerDay.generation ?? [])).toBe(16);
    expect(litHours(result?.winterDay.generation ?? [])).toBe(8);
    const summer = result?.summerDay.generation ?? [];
    expect(summer[5]).toBeGreaterThan(0);
    expect(summer[18]).toBeGreaterThan(0);
    expect(summer[12]).toBeGreaterThan(summer[8]);
  });

  it('takes bright and dull days either side of the average without changing the total', () => {
    const parsed = parsePvgis(warrington);
    const kwp = 300;
    const base = {
      monthlyGenerationKwh: (parsed?.monthly ?? []).map((value) => value * kwp),
      annualGenerationKwh: (parsed?.eY ?? 0) * kwp,
      annualLoadKwh: 420000,
      latitudeDeg: 53.39,
      pattern: { daysPerWeek: 5, hourStart: 8, hourEnd: 18, weekendUsePercent: 20 },
      baseLoadFraction: null,
    };
    const alike = typicalDayBalance({ ...base, dayToDaySpread: null });
    const spread = typicalDayBalance({ ...base, dayToDaySpread: 0.6 });
    expect(alike?.dayToDaySpread).toBe(0);
    expect(spread?.dayToDaySpread).toBe(0.6);
    expect((spread?.selfConsumedKwh ?? 0) + (spread?.exportedKwh ?? 0)).toBeCloseTo(spread?.generationKwh ?? 0, 1);
    expect(spread?.generationKwh).toBeCloseTo(alike?.generationKwh ?? 0, 6);
    expect(spread?.selfConsumedKwh).toBeLessThan(alike?.selfConsumedKwh ?? 0);
    // A spread outside 0 to 1 is not applied, and no other figure is put in its place.
    expect(typicalDayBalance({ ...base, dayToDaySpread: 1.5 })?.selfConsumedKwh).toBeCloseTo(alike?.selfConsumedKwh ?? 0, 6);
    expect(typicalDayBalance({ ...base })?.selfConsumedKwh).toBeCloseTo(alike?.selfConsumedKwh ?? 0, 6);
  });

  it('uses the shipped export share for every operating pattern', () => {
    const share = numberFrom(assumptions, 'profile.exportShare');
    expect(share).toBeCloseTo(0.1, 5);
    expect(numberFrom(assumptions, 'profile.dayToDaySpread')).toBeNull();
    const parsed = parsePvgis(warrington);
    const run = (daysPerWeek: number) => assess({
      assumptions,
      planes: [{
        mount: 'pitched',
        pitchDeg: 35,
        compassDeg: 180,
        shading: 'not_assessed',
        ring: null,
        typedAreaM2: 100,
        exclusions: [],
        kwp: 18,
        moduleCount: null,
        pvgis: {
          eY: (parsed?.eY ?? 0) * 18,
          sdY: parsed?.sdY ?? null,
          monthly: (parsed?.monthly ?? []).map((value) => value * 18),
          radiationDb: parsed?.radiationDb ?? '',
          yearMin: parsed?.yearMin ?? null,
          yearMax: parsed?.yearMax ?? null,
        },
      }],
      latitude: 53.39,
      annualLoadKwh: 20000,
      importRate: 0.28,
      exportRate: 0.09,
      daysPerWeek,
      hourStart: 0,
      hourEnd: 24,
      weekendUsePercent: 100,
      userCapex: null,
      showPayback: false,
      showCarbon: false,
    });
    const weekday = run(5);
    const always = run(7);
    expect(weekday.balance?.method).toBe('fixed-export-share');
    expect(always.balance?.selfConsumedKwh).toBeCloseTo(weekday.balance?.selfConsumedKwh ?? 0, 5);
    expect(weekday.balance?.exportedKwh).toBeCloseTo((weekday.annualKwh ?? 0) * 0.1, 4);
    expect((weekday.balance?.selfConsumedKwh ?? 0) + (weekday.balance?.exportedKwh ?? 0)).toBeCloseTo(weekday.annualKwh ?? 0, 4);
  });
});

describe('finance and confidence', () => {
  it('uses the visitor tariff and leaves escalation at today\'s prices', () => {
    const money = yearOne({ selfConsumedKwh: 1000, exportedKwh: 200, importRate: 0.25, exportRate: 0.05, omCost: null });
    expect(money.importSaving).toBeCloseTo(250, 5);
    expect(money.exportIncome).toBeCloseTo(10, 5);
    expect(money.omCost).toBeNull();
    expect(escalated(250, 0, 4)).toBe(250);
  });

  it('hides payback, capex bands, carbon and lifetime unless configured', () => {
    const hidden = resolvePayback({ userCapex: null, bandPerKwp: null, kwp: 40, showPayback: false, year1Benefit: 1000 });
    expect(hidden.mode).toBe('hidden');
    const flagged = resolvePayback({ userCapex: null, bandPerKwp: null, kwp: 40, showPayback: true, year1Benefit: 1000 });
    expect(flagged.mode).toBe('hidden');
    const own = resolvePayback({ userCapex: 8000, bandPerKwp: null, kwp: 40, showPayback: false, year1Benefit: 1000 });
    expect(own.mode).toBe('user');
    expect(own.years).toBeCloseTo(8, 5);
  });

  it('does not turn an empty cost setting into zero', () => {
    const bands = (JSON.parse(readFileSync(new URL('../../lynx-pv-tool/config/cost-bands.json', import.meta.url), 'utf8')) as { bands: CostBand[] }).bands.map((band) => ({
      ...band,
      lowPerKwp: null,
      highPerKwp: null,
    }));
    const result = projectCosts({
      annualKwh: 93749,
      kwp: 100,
      profileSelfKwh: 40000,
      profileExportKwh: 53749,
      selfPercent: null,
      importGbp: null,
      exportGbp: null,
      inflationPercent: null,
      degradationPercent: 0.5,
      years: 25,
      omPerKwp: null,
      bands,
      userCapex: null,
      carbonKgPerKwh: null,
    });
    expect(result.capexLow).toBeNull();
    expect(result.capexHigh).toBeNull();
    expect(result.year1Saving).toBeNull();
    expect(result.paybackLow).toBeNull();
    expect(result.cumulativeNet).toBeNull();
    expect(result.cashflow).toBeNull();
    expect(result.carbonAnnualKg).toBeNull();
    expect(result.breakevenYear).toBeNull();
  });

  it('prices a sized system from bands, a self-consumption share, degradation and O&M', () => {
    const edges = (JSON.parse(readFileSync(new URL('../../lynx-pv-tool/config/cost-bands.json', import.meta.url), 'utf8')) as { bands: CostBand[] }).bands;
    expect(bandForSize(49, edges.map((band) => ({ ...band, lowPerKwp: 1, highPerKwp: 1 })))?.id).toBe('under50');
    expect(bandForSize(50, edges.map((band) => ({ ...band, lowPerKwp: 1, highPerKwp: 1 })))?.id).toBe('to250');
    expect(bandForSize(100, edges.map((band) => ({ ...band, lowPerKwp: 1, highPerKwp: 1 })))?.id).toBe('to250');
    expect(bandForSize(250, edges.map((band) => ({ ...band, lowPerKwp: 1, highPerKwp: 1 })))?.id).toBe('to250');
    expect(bandForSize(1000, edges.map((band) => ({ ...band, lowPerKwp: 1, highPerKwp: 1 })))?.id).toBe('to1000');
    expect(bandForSize(1001, edges.map((band) => ({ ...band, lowPerKwp: 1, highPerKwp: 1 })))?.id).toBe('over1000');

    const bands = edges.map((band) => ({ ...band, lowPerKwp: band.id === 'to250' ? 1000 : 1, highPerKwp: band.id === 'to250' ? 2000 : 1 }));
    const priced = projectCosts({
      annualKwh: 1000,
      kwp: 100,
      profileSelfKwh: null,
      profileExportKwh: null,
      selfPercent: 50,
      importGbp: 0.2,
      exportGbp: 0.1,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 2,
      omPerKwp: 0,
      bands,
      userCapex: null,
      carbonKgPerKwh: 0.2,
    });
    expect(priced.capexLow).toBeCloseTo(100000, 5);
    expect(priced.capexHigh).toBeCloseTo(200000, 5);
    expect(priced.year1Saving).toBeCloseTo(150, 5);
    expect(priced.paybackLow).toBeCloseTo(100000 / 150, 5);
    expect(priced.paybackHigh).toBeCloseTo(200000 / 150, 5);
    expect(priced.cumulativeGross).toBeCloseTo(300, 5);
    expect(priced.savingBasis).toBe('net');
    expect(priced.cumulativeNetLow).toBeCloseTo(300 - 200000, 5);
    expect(priced.cumulativeNetHigh).toBeCloseTo(300 - 100000, 5);
    expect(priced.cumulativeNet).toBeNull();
    expect(priced.cashflow?.[0].cumulative).toBeCloseTo(-150000, 5);
    expect(priced.breakevenYear).toBeNull();
    expect(priced.carbonAnnualKg).toBeCloseTo(200, 5);
    expect(priced.carbonLifetimeKg).toBeCloseTo(400, 5);
    expect(priced.split).toBe('setting');

    const early = projectCosts({
      annualKwh: 1000,
      kwp: 1,
      profileSelfKwh: null,
      profileExportKwh: null,
      selfPercent: 100,
      importGbp: 0.5,
      exportGbp: null,
      inflationPercent: 0,
      degradationPercent: 10,
      years: 2,
      omPerKwp: 0,
      bands: edges.map((band) => ({ ...band, lowPerKwp: 100, highPerKwp: 100 })),
      userCapex: 80,
      carbonKgPerKwh: 0.2,
    });
    expect(early.year1Saving).toBeCloseTo(500, 5);
    expect(early.cumulativeGross).toBeCloseTo(500 + 450, 5);
    expect(early.savingBasis).toBe('net');
    expect(early.cumulativeNet).toBeCloseTo(500 + 450 - 80, 5);
    expect(early.carbonLifetimeKg).toBeCloseTo(380, 5);
    expect(early.userPayback).toBeCloseTo(80 / 500, 5);
    expect(early.cashflow?.[0].cumulative).toBeCloseTo(-100, 5);
    expect(early.breakevenYear).toBe(1);

    const withoutOm = projectCosts({
      annualKwh: 1000,
      kwp: 100,
      profileSelfKwh: 500,
      profileExportKwh: 500,
      selfPercent: null,
      importGbp: 0.2,
      exportGbp: 0.1,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 2,
      omPerKwp: null,
      bands,
      userCapex: null,
      carbonKgPerKwh: null,
    });
    expect(withoutOm.year1Saving).toBeCloseTo(150, 5);
    expect(withoutOm.cumulativeNet).toBeNull();
    expect(withoutOm.cashflow).toBeNull();
    expect(withoutOm.split).toBe('profile');
  });

  it('rates confidence from the shown rubric and hides it when thresholds are null', () => {
    const rated = rateConfidence({
      drawnGeometry: true,
      pitchAndOrientationSet: true,
      shadingFactorApplied: false,
      userCapexEntered: false,
      goodAt: 2,
      strongAt: 3,
    });
    expect(rated.rating).toBe('good');
    expect(rated.points).toBe(2);
    const hidden = rateConfidence({
      drawnGeometry: true,
      pitchAndOrientationSet: true,
      shadingFactorApplied: false,
      userCapexEntered: false,
      goodAt: null,
      strongAt: null,
    });
    expect(hidden.rating).toBeNull();
  });
});

describe('assessment gating', () => {
  it('uses the Warrington fixture for one typed plane and hides unconfigured outputs', () => {
    const view = assess({
      assumptions,
      planes: [
        {
          mount: 'pitched',
          pitchDeg: 35,
          compassDeg: 180,
          shading: 'not_assessed',
          ring: null,
          typedAreaM2: 100,
          exclusions: [],
          kwp: 1,
          moduleCount: null,
          pvgis: warrington,
        },
      ],
      latitude: 53.39,
      annualLoadKwh: 20000,
      importRate: 0.3,
      exportRate: null,
      daysPerWeek: 5,
      hourStart: 8,
      hourEnd: 18,
      weekendUsePercent: 0,
      userCapex: null,
      showPayback: false,
      showCarbon: false,
    });
    expect(withinRelative(view.annualKwh ?? 0, 937.49, 0.005)).toBe(true);
    expect(view.specificYield).toBeCloseTo(937.49, 2);
    expect(view.moduleCount).toBeNull();
    expect(view.paybackMode).toBe('hidden');
    expect(view.paybackYears).toBeNull();
    expect(view.carbonHidden).toBe(true);
    expect(view.lifetimeHidden).toBe(true);
    expect(view.omHidden).toBe(true);
    expect(view.allowance).toBe('none');
    expect(view.importSaving).not.toBeNull();
    expect(view.balance?.method).toBe('fixed-export-share');
    expect(view.balance?.exportedKwh).toBeCloseTo((view.balance?.generationKwh ?? 0) * 0.1, 5);
    expect(view.balance?.selfConsumedKwh).toBeCloseTo((view.balance?.generationKwh ?? 0) * 0.9, 5);
  });

  it('does not present a 1 kWp PVGIS total as the site annual generation when the system size is unknown', () => {
    const view = assess({
      assumptions,
      planes: [
        {
          mount: 'pitched',
          pitchDeg: 35,
          compassDeg: 180,
          shading: 'not_assessed',
          ring: null,
          typedAreaM2: 500,
          exclusions: [],
          kwp: null,
          moduleCount: null,
          referenceOnly: true,
          pvgis: warrington,
        },
      ],
      latitude: 53.39,
      annualLoadKwh: 20000,
      importRate: 0.25,
      exportRate: 0,
      daysPerWeek: 5,
      hourStart: 8,
      hourEnd: 18,
      weekendUsePercent: 0,
      userCapex: null,
      showPayback: false,
      showCarbon: false,
    });
    expect(view.kwp).toBeNull();
    expect(view.annualKwh).toBeNull();
    expect(view.year1Benefit).toBeNull();
    expect(view.importSaving).toBeNull();
    expect(view.balance).toBeNull();
    expect(view.specificYield).toBeCloseTo(937.49, 2);
  });

  it('does not substitute a yield when near shading has no factor', () => {
    const view = assess({
      assumptions,
      planes: [
        {
          mount: 'flat',
          pitchDeg: 10,
          compassDeg: 180,
          shading: 'some',
          ring: null,
          typedAreaM2: 100,
          exclusions: [],
          kwp: 1,
          moduleCount: null,
          pvgis: warrington,
        },
      ],
      latitude: 53.39,
      annualLoadKwh: 20000,
      importRate: 0.3,
      exportRate: 0,
      daysPerWeek: 5,
      hourStart: 8,
      hourEnd: 18,
      weekendUsePercent: 0,
      userCapex: null,
      showPayback: false,
      showCarbon: false,
    });
    expect(view.shadeBlocked).toBe(false);
    expect(view.annualKwh).toBeCloseTo(937.49, 2);
    expect(view.importSaving).not.toBeNull();
  });
});

describe('visitor assumption wording', () => {
  it('does not hand the visitor a config key', () => {
    const copy = JSON.parse(readFileSync(new URL('../../lynx-pv-tool/copy/en-GB.json', import.meta.url), 'utf8')) as {
      results: { assumptionLines: Record<string, string> };
    };
    const rendered = assumptionLines(assumptions).map((line) => {
      const template = copy.results.assumptionLines[line.id] ?? '';
      return template.replace('{value}', String(line.value ?? ''));
    });
    expect(rendered.join('\n')).toContain('System losses: 14%');
    expect(rendered.join('\n')).toContain('to be confirmed by Lynx');
    expect(rendered.join('\n')).not.toMatch(/pvgis\.lossPercent|module\.wattPeak|mounting\.pitched|mounting\.flat|capex\.bands/);
  });
});

describe('sizing hint', () => {
  it('scales kWp toward demand without treating the hint as a yield', () => {
    expect(kwpForDemand(100, 90000, 40000, 1)).toBeCloseTo(44.444, 2);
    expect(kwpForDemand(10, 5000, 20000, 1)).toBe(10);
    const trimmed = trimModulesToDemand(
      [{ id: 'a', kwp: 10, specific: 900, annualKwh: 9000 }],
      4500,
      1,
      500,
    );
    expect(trimmed[0].kwp).toBeCloseTo(5, 5);
  });
});
