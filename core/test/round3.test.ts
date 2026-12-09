import { describe, expect, it } from 'vitest';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import { projectCosts, type CostBand } from '../src/finance';
import { ukLongDate } from '../../app/src/format';
import { costLines, type Economics } from '../../app/src/money';
import { initialState, siteCanContinue } from '../../app/src/state';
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
});
