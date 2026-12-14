import { describe, expect, it } from 'vitest';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import { projectCosts, roofGroup, type CostBand } from '../src/finance';
import { ukLongDate } from '../../app/src/format';
import { buildAssessment } from '../../app/src/model';
import assumptionsFile from '../../lynx-pv-tool/config/assumptions.json';
import type { AssumptionsFile } from '../src/assumptions';
import { costLines, type Economics } from '../../app/src/money';
import { initialState, siteCanContinue, withRateDefaults } from '../../app/src/state';
import type { CopyTree } from '../../app/src/i18n';
import { readFileSync } from 'node:fs';

const copy = copyFile as CopyTree;
const edges = (JSON.parse(readFileSync(new URL('../../lynx-pv-tool/config/cost-bands.json', import.meta.url), 'utf8')) as { bands: CostBand[] }).bands;

describe('round 3', () => {
  it('formats a UK date and shows carbon without a price', () => {
    expect(ukLongDate(new Date('2026-12-09T12:00:00Z'))).toBe('9 December 2026');
    const result = projectCosts({
      annualKwh: 1000,
      kwp: 10,
      profileSelfKwh: 400,
      profileExportKwh: 600,
      selfPercent: null,
      importGbp: null,
      exportGbp: null,
      inflationPercent: null,
      degradationPercent: 0.5,
      years: 2,
      omPerKwp: null,
      bands: edges.map((band) => ({ ...band, lowPerKwp: null, highPerKwp: null })),
      userCapex: null,
      carbonKgPerKwh: 0.177,
    });
    expect(result.carbonAnnualKg).toBeCloseTo(177, 5);
    expect(result.carbonLifetimeKg).toBeCloseTo(177 + 177 * 0.995, 3);
    expect(result.capexLow).toBeNull();
    const lines = costLines(copy, {
      example: false,
      kwpPerM2: null,
      importPence: null,
      exportPence: null,
      selfPercent: null,
      inflationPercent: null,
      omPerKwp: null,
      degradationPercent: 0.5,
      years: 2,
      carbonKgPerKwh: 0.177,
      carbonSource: 'DESNZ 2025',
      carbonYear: '2025',
      bands: [],
    } satisfies Economics, result, initialState());
    expect(lines.showMoney).toBe(false);
    expect(lines.carbonAnnual).not.toBeNull();
    expect(lines.cumulativeLabel).toContain('25-year');
  });

  it('names the rate the visitor entered', () => {
    const result = projectCosts({
      annualKwh: 1000,
      kwp: 10,
      profileSelfKwh: 400,
      profileExportKwh: 600,
      selfPercent: null,
      importGbp: 0.25,
      exportGbp: 0.05,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 1,
      omPerKwp: 0,
      bands: edges.map((band) => ({ ...band, lowPerKwp: null, highPerKwp: null })),
      userCapex: null,
      carbonKgPerKwh: null,
    });
    const lines = costLines(copy, {
      example: false,
      kwpPerM2: null,
      importPence: null,
      exportPence: null,
      selfPercent: null,
      inflationPercent: 0,
      omPerKwp: 0,
      degradationPercent: 0,
      years: 1,
      carbonKgPerKwh: null,
      carbonSource: '',
      carbonYear: '',
      bands: [],
    }, result, { ...initialState(), importRate: '25', usePence: true });
    expect(lines.tariff.join(' ')).toContain('25 pence per kWh');
    expect(lines.tariff.join(' ')).not.toContain('the unit rate you entered');
  });

  it('lets a visitor continue after a failed lookup by typing the roof area', () => {
    const base = { ...initialState(), postcode: 'WA1 1RW', siteType: 'warehouse' };
    expect(siteCanContinue(base)).toBe(false);
    expect(siteCanContinue({ ...base, locationSkipped: true })).toBe(true);
    expect(siteCanContinue({ ...base, lat: 53.38, pinConfirmed: true })).toBe(true);
    expect(siteCanContinue({ ...base, locationSkipped: true, siteType: '' })).toBe(false);
  });

  it('prices a roof type, falls back to size bands, and adds grid connection only above 50 kWp', () => {
    const rates = { tileSlate: 800, trapezoidal: 650, standingSeam: 760, flat: 710 };
    const bands = edges.map((band) => ({ ...band, lowPerKwp: 1000, highPerKwp: 1100 }));
    const shared = {
      annualKwh: 10000,
      profileSelfKwh: 4000,
      profileExportKwh: 6000,
      selfPercent: null,
      importGbp: 0.28,
      exportGbp: 0.09,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 1,
      omPerKwp: 0,
      bands,
      userCapex: null,
      carbonKgPerKwh: null,
      roofRates: rates,
      roofSpreadPercent: 10,
      gridConnectionGbp: 1500,
      gridThresholdKwp: 50,
    };
    const tile = projectCosts({ ...shared, kwp: 60, roofPlanes: [{ kwp: 60, mount: 'pitched_tile' }] });
    expect(roofGroup('pitched_slate')).toBe('tileSlate');
    expect(roofGroup('flat_membrane')).toBe('flat');
    expect(tile.pricingBasis).toBe('roof');
    expect(tile.capexLow).toBeCloseTo(60 * 800 * 0.9, 5);
    expect(tile.capexHigh).toBeCloseTo(60 * 800 * 1.1, 5);
    expect(tile.gridApplies).toBe(true);
    expect(tile.gridGbp).toBe(1500);
    expect(tile.paybackLow).toBeCloseTo(((tile.capexLow ?? 0) + 1500) / (tile.year1Saving ?? 1), 5);
    const flat = projectCosts({ ...shared, kwp: 18, roofPlanes: [{ kwp: 18, mount: 'flat_concrete' }] });
    expect(flat.pricingBasis).toBe('roof');
    expect(flat.capexLow).toBeCloseTo(18 * 710 * 0.9, 5);
    expect(flat.gridApplies).toBe(false);
    expect(flat.gridGbp).toBeNull();
    const atLimit = projectCosts({ ...shared, kwp: 50, roofPlanes: [{ kwp: 50, mount: 'pitched_metal' }] });
    expect(atLimit.gridApplies).toBe(false);
    expect(atLimit.capexLow).toBeCloseTo(50 * 650 * 0.9, 5);
    const pending = projectCosts({ ...shared, kwp: 60, gridConnectionGbp: null, roofPlanes: [{ kwp: 60, mount: 'pitched_tile' }] });
    expect(pending.gridApplies).toBe(true);
    expect(pending.gridGbp).toBeNull();
    expect(pending.paybackLow).toBeCloseTo((pending.capexLow ?? 0) / (pending.year1Saving ?? 1), 5);
    const fallback = projectCosts({
      ...shared,
      kwp: 60,
      roofRates: { tileSlate: null, trapezoidal: null, standingSeam: null, flat: null },
      roofPlanes: [{ kwp: 60, mount: 'pitched_tile' }],
    });
    expect(fallback.pricingBasis).toBe('band');
    expect(fallback.capexLow).toBeCloseTo(60000, 5);
    const lines = costLines(copy, {
      example: true,
      kwpPerM2: null,
      importPence: 28,
      exportPence: 9,
      selfPercent: null,
      inflationPercent: null,
      omPerKwp: null,
      degradationPercent: null,
      years: null,
      carbonKgPerKwh: null,
      carbonSource: '',
      carbonYear: '',
      bands: [],
    } satisfies Economics, tile, { ...initialState(), importRate: '28', exportRate: '9', usePence: true });
    expect(lines.exclusions).toBe('Excludes VAT, scaffolding and grid connection costs.');
    expect(lines.gridLine).toContain('£1,500');
    expect(lines.gridLine).toContain('Connection Offer Expenses');
    expect(lines.tariff.join(' ')).toContain('Import rate used: 28 pence per kWh');
    expect(lines.tariff.join(' ')).toContain('Export rate used: 9 pence per kWh');
    const hidden = costLines(copy, {
      example: false,
      kwpPerM2: null,
      importPence: 28,
      exportPence: 9,
      selfPercent: null,
      inflationPercent: null,
      omPerKwp: null,
      degradationPercent: null,
      years: null,
      carbonKgPerKwh: null,
      carbonSource: '',
      carbonYear: '',
      bands: [],
    }, pending, initialState());
    expect(hidden.gridLine).toBe('Grid connection costs for systems over 50 kWp will be confirmed by a member of our team.');
    const under = costLines(copy, {
      example: false,
      kwpPerM2: null,
      importPence: 28,
      exportPence: 9,
      selfPercent: null,
      inflationPercent: null,
      omPerKwp: null,
      degradationPercent: null,
      years: null,
      carbonKgPerKwh: null,
      carbonSource: '',
      carbonYear: '',
      bands: [],
    }, flat, initialState());
    expect(under.gridLine).toBeNull();
    expect(under.exclusions).toContain('Excludes VAT');
    const filled = withRateDefaults(initialState(), 28, 9);
    expect(filled.importRate).toBe('28');
    expect(filled.exportRate).toBe('9');
    expect(filled.usePence).toBe(true);
    expect(withRateDefaults({ ...filled, importRate: '31', exportRate: '4' }, 28, 9).importRate).toBe('31');
    expect(withRateDefaults(initialState(), 30, 11).importRate).toBe('30');
    expect(withRateDefaults(initialState(), 30, 11).exportRate).toBe('11');
  });

  it('estimates generation, saving, payback and carbon when near shading and annual use are left unset', () => {
    const assumptions = assumptionsFile as AssumptionsFile;
    const annual = 16381.62;
    const state = {
      ...initialState(),
      lat: 53.38,
      lon: -2.6,
      siteType: 'warehouse',
      pinConfirmed: true,
      planes: [{ ...initialState().planes[0], typedArea: '100', mount: 'pitched_tile', shading: 'not_assessed' as const }],
      importRate: '28',
      exportRate: '9',
      usePence: true,
    };
    const view = buildAssessment(
      state,
      assumptions,
      [{ eY: annual, monthly: Array.from({ length: 12 }, () => annual / 12), sdY: 400, radiationDb: 'PVGIS-SARAH3', yearMin: 2005, yearMax: 2023 }],
      { showPayback: true, showCarbon: true },
      0.235,
    );
    expect(view.kwp).toBeCloseTo(23.5, 5);
    expect(view.balance?.exportedKwh).toBeCloseTo((view.annualKwh ?? 0) * 0.1, 3);
    expect(view.annualKwh).toBeCloseTo(annual, 1);
    expect(view.specificYield).toBeGreaterThan(0);
    expect(view.loadAssumed).toBe(true);
    expect(view.balance?.selfConsumedKwh).toBeGreaterThan(0);
    expect(view.balance?.exportedKwh).toBeGreaterThan(0);
    expect(view.year1Benefit).toBeGreaterThan(0);
    expect(view.shadeBlocked).toBe(false);
    const priced = projectCosts({
      annualKwh: view.annualKwh,
      kwp: view.kwp,
      profileSelfKwh: view.balance?.selfConsumedKwh ?? null,
      profileExportKwh: view.balance?.exportedKwh ?? null,
      selfPercent: null,
      importGbp: 0.28,
      exportGbp: 0.09,
      inflationPercent: 0,
      degradationPercent: 0.5,
      years: 25,
      omPerKwp: 12,
      bands: edges.map((band) => ({ ...band, lowPerKwp: 800, highPerKwp: 900 })),
      userCapex: null,
      carbonKgPerKwh: 0.177,
      gridConnectionGbp: null,
      gridThresholdKwp: 50,
    });
    expect(priced.carbonAnnualKg).toBeCloseTo(annual * 0.177, 0);
    expect(priced.carbonLifetimeKg).toBeGreaterThan(priced.carbonAnnualKg ?? 0);
    expect(priced.paybackLow).not.toBeNull();
    expect(priced.cumulativeNetLow).not.toBeNull();
    expect(priced.gridApplies).toBe(false);
  });

  it('does not change the figures when roof shading is full', () => {
    const assumptions = assumptionsFile as AssumptionsFile;
    const annual = 1000;
    const yields = [{ eY: annual, monthly: Array.from({ length: 12 }, () => annual / 12), sdY: 10, radiationDb: 'PVGIS-SARAH3', yearMin: 2005, yearMax: 2023 }];
    const base = {
      ...initialState(),
      lat: 53.38,
      lon: -2.6,
      planes: [{ ...initialState().planes[0], typedArea: '100', mount: 'pitched_tile', shading: 'not_assessed' as const, roofShading: 'none' as const }],
    };
    const flags = { showPayback: false, showCarbon: false };
    const none = buildAssessment(base, assumptions, yields, flags, 0.235);
    const full = buildAssessment({
      ...base,
      planes: [{ ...base.planes[0], roofShading: 'full' }],
    }, assumptions, yields, flags, 0.235);
    expect(full.annualKwh).toBe(none.annualKwh);
    expect(full.kwp).toBe(none.kwp);
    expect(full.year1Benefit).toBe(none.year1Benefit);
  });
});
