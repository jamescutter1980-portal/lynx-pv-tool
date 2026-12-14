import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import assumptionsFile from '../../lynx-pv-tool/config/assumptions.json';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import type { AssumptionsFile } from '../src/assumptions';
import { projectCosts, type CostBand } from '../src/finance';
import { checkFormToken, signFormToken } from '../src/form-token';
import { httpsWebhookUrl, webhookBody, webhookSignature } from '../src/webhook-sign';
import { createHmac } from 'node:crypto';
import { assess } from '../src/assess';
import { parsePvgis } from '../src/yield';
import { browserEconomics, containsRateTable, costLines, type Economics } from '../../app/src/money';
import { panelDensity, preparePlanes } from '../../app/src/model';
import { initialState, type ToolState } from '../../app/src/state';
import type { CopyTree } from '../../app/src/i18n';

const assumptions = assumptionsFile as AssumptionsFile;
const copy = copyFile as CopyTree;
const edges = (JSON.parse(readFileSync(new URL('../../lynx-pv-tool/config/cost-bands.json', import.meta.url), 'utf8')) as { bands: CostBand[] }).bands;

function state(partial: Partial<ToolState> = {}): ToolState {
  return { ...initialState(), lossPercent: '14', kMatch: '1', ...partial };
}

function economics(partial: Partial<Economics> = {}): Economics {
  return {
    example: false,
    kwpPerM2: null,
    importPence: null,
    exportPence: null,
    selfPercent: null,
    inflationPercent: null,
    omPerKwp: null,
    degradationPercent: 0.5,
    years: 25,
    carbonKgPerKwh: null,
    carbonSource: '',
    carbonYear: '',
    bands: edges.map((band) => ({ ...band, lowPerKwp: null, highPerKwp: null })),
    ...partial,
  };
}

describe('net and gross saving', () => {
  it('takes an installed cost off and keeps the gross label when no cost is known', () => {
    const shared = {
      annualKwh: 1000,
      kwp: 10,
      profileSelfKwh: 400,
      profileExportKwh: 600,
      selfPercent: null,
      importGbp: 0.2,
      exportGbp: 0.05,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 2,
      omPerKwp: 0,
      carbonKgPerKwh: null,
    };
    const open = edges.map((band) => ({ ...band, lowPerKwp: null, highPerKwp: null }));
    const gross = projectCosts({ ...shared, bands: open, userCapex: null });
    expect(gross.cumulativeGross).toBeCloseTo(220, 5);
    expect(gross.savingBasis).toBe('gross');
    expect(gross.cumulativeNet).toBeNull();
    const grossLines = costLines(copy, economics(), gross, state());
    expect(grossLines.cumulativeLabel).toBe('25-year gross saving (before installation cost)');
    expect(grossLines.cumulative).toBe('£220');

    const net = projectCosts({
      ...shared,
      bands: edges.map((band) => ({ ...band, lowPerKwp: band.id === 'under50' ? 100 : null, highPerKwp: band.id === 'under50' ? 150 : null })),
      userCapex: null,
    });
    expect(net.capexLow).toBeCloseTo(1000, 5);
    expect(net.capexHigh).toBeCloseTo(1500, 5);
    expect(net.savingBasis).toBe('net');
    expect(net.cumulativeNetLow).toBeCloseTo(220 - 1500, 5);
    expect(net.cumulativeNetHigh).toBeCloseTo(220 - 1000, 5);
    const netLines = costLines(copy, economics(), net, state());
    expect(netLines.cumulativeLabel).toBe('25-year net saving (after installation cost)');
    expect(netLines.cumulative).toContain('£');
    expect(netLines.showMoney).toBe(true);
  });
});

describe('one used-on-site share', () => {
  it('prices the modelled split instead of a different fixed percentage', () => {
    const result = projectCosts({
      annualKwh: 1000,
      kwp: 10,
      profileSelfKwh: 400,
      profileExportKwh: 600,
      selfPercent: 10,
      importGbp: 0.2,
      exportGbp: 0.05,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 1,
      omPerKwp: 0,
      bands: edges.map((band) => ({ ...band, lowPerKwp: null, highPerKwp: null })),
      userCapex: null,
      carbonKgPerKwh: null,
    });
    expect(result.split).toBe('profile');
    expect(result.selfKwh).toBeCloseTo(400, 5);
    expect(result.year1Saving).toBeCloseTo(400 * 0.2 + 600 * 0.05, 5);
    const lines = costLines(copy, economics({ selfPercent: 10, exportShare: 0.1 }), result, state());
    expect(lines.tariff.join(' ')).toContain('We assume 10% of generation is exported');
    expect(result.year1Saving).not.toBeCloseTo(1000 * 0.1 * 0.2 + 1000 * 0.9 * 0.05, 5);
  });

  it('changes the export sentence when the admin export share changes', () => {
    const result = projectCosts({
      annualKwh: 1000,
      kwp: 10,
      profileSelfKwh: 900,
      profileExportKwh: 100,
      selfPercent: null,
      importGbp: 0.28,
      exportGbp: 0.09,
      inflationPercent: 0,
      degradationPercent: 0,
      years: 1,
      omPerKwp: 0,
      bands: edges.map((band) => ({ ...band, lowPerKwp: null, highPerKwp: null })),
      userCapex: null,
      carbonKgPerKwh: null,
    });
    const ten = costLines(copy, economics({ exportShare: 0.1 }), result, state()).tariff.join(' ');
    const twenty = costLines(copy, economics({ exportShare: 0.2 }), result, state()).tariff.join(' ');
    expect(ten).toContain('We assume 10% of generation is exported');
    expect(twenty).toContain('We assume 20% of generation is exported');
    expect(twenty).not.toContain('We assume 10% of generation is exported');
  });
});

describe('figures before cost settings', () => {
  it('shows generation and used-on-site from the working density and leaves money out', () => {
    const density = panelDensity(null, assumptions);
    expect(density.workingDefault).toBe(true);
    expect(density.kwpPerM2).toBeCloseTo(0.235, 5);
    const draft = state({
      lat: 53.39,
      lon: -2.59,
      planes: [
        {
          ...initialState().planes[0],
          mode: 'type',
          typedArea: '500',
          mount: 'pitched_tile',
          pitch: '35',
          orientation: '180',
          shading: 'not_assessed',
        },
      ],
      annualKwh: '80000',
      importRate: '0.25',
      daysPerWeek: '5',
      hourStart: '8',
      hourEnd: '18',
      weekendUsePercent: '0',
    });
    const prepared = preparePlanes(draft, assumptions, density.kwpPerM2);
    expect(prepared[0].kwp).toBeCloseTo(117.5, 5);
    expect(prepared[0].referenceOnly).toBe(false);
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/pvgis-warrington-1kwp.json', import.meta.url), 'utf8'));
    const parsed = parsePvgis(fixture);
    const kwp = prepared[0].kwp ?? 0;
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
          kwp,
          moduleCount: null,
          pvgis: {
            eY: (parsed?.eY ?? 0) * kwp,
            sdY: parsed?.sdY === null || parsed?.sdY === undefined ? null : parsed.sdY * kwp,
            monthly: (parsed?.monthly ?? []).map((value) => value * kwp),
            radiationDb: parsed?.radiationDb ?? '',
            yearMin: parsed?.yearMin ?? null,
            yearMax: parsed?.yearMax ?? null,
          },
        },
      ],
      latitude: 53.39,
      annualLoadKwh: 80000,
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
    expect(view.annualKwh).not.toBeNull();
    expect(view.balance?.selfConsumedKwh).toBeGreaterThan(0);
    const lines = costLines(copy, economics(), {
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
    }, draft);
    expect(lines.showMoney).toBe(false);
    expect(view.annualKwh).not.toBeNull();
    expect(lines.capex).toBeNull();
    expect(lines.year1).toBeNull();
    expect(lines.cumulative).toBeNull();
  });
});

describe('rate table stays off the page', () => {
  it('sends a cost result and not the pounds-per-kWp bands', () => {
    const full = economics({
      bands: edges.map((band) => ({ ...band, lowPerKwp: 800, highPerKwp: 1200 })),
    });
    expect(containsRateTable(full)).toBe(true);
    const browser = browserEconomics(full);
    expect(browser.bands).toEqual([]);
    expect(containsRateTable(browser)).toBe(false);
    const server = projectCosts({
      annualKwh: 1000,
      kwp: 10,
      profileSelfKwh: 400,
      profileExportKwh: 600,
      selfPercent: null,
      importGbp: 0.2,
      exportGbp: 0.05,
      inflationPercent: null,
      degradationPercent: null,
      years: null,
      omPerKwp: null,
      bands: full.bands,
      userCapex: null,
      carbonKgPerKwh: null,
    });
    const payload = {
      capexLow: server.capexLow,
      capexHigh: server.capexHigh,
      year1Saving: server.year1Saving,
      paybackLow: server.paybackLow,
      paybackHigh: server.paybackHigh,
    };
    expect(containsRateTable(payload)).toBe(false);
    expect(payload.capexLow).toBeGreaterThan(0);
    const lines = costLines(copy, browser, server, state({ importRate: '0.2' }));
    expect(lines.capex).not.toBeNull();
    expect(lines.showMoney).toBe(true);
    expect(containsRateTable(lines)).toBe(false);
  });
});

describe('form token', () => {
  const secret = 'form-secret';
  const minAge = 3;
  const maxAge = 86400;

  it('refuses a form that is too fast, too old, or not signed by the server', () => {
    const now = 1_700_000_000;
    const ready = signFormToken(now - 30, secret);
    expect(checkFormToken(ready, now, secret, minAge, maxAge)).toBe('ok');
    expect(checkFormToken(signFormToken(now - 1, secret), now, secret, minAge, maxAge)).toBe('fast');
    expect(checkFormToken(signFormToken(now - maxAge - 1, secret), now, secret, minAge, maxAge)).toBe('stale');
    expect(checkFormToken(signFormToken(now - 30, 'other-secret'), now, secret, minAge, maxAge)).toBe('invalid');
    expect(checkFormToken(String(now - 30), now, secret, minAge, maxAge)).toBe('invalid');
    const tampered = ready.slice(0, -1) + (ready.endsWith('a') ? 'b' : 'a');
    expect(checkFormToken(tampered, now, secret, minAge, maxAge)).toBe('invalid');
  });
});

describe('webhook signature', () => {
  it('accepts only https and signs a body that contains the timestamp', () => {
    expect(httpsWebhookUrl('https://crm.example/hook')).toBe(true);
    expect(httpsWebhookUrl('http://crm.example/hook')).toBe(false);
    expect(httpsWebhookUrl('https://user:pass@crm.example/hook')).toBe(false);
    expect(httpsWebhookUrl('not a url')).toBe(false);
    const body = webhookBody({ ref: 'LPV1' }, 1_700_000_000);
    expect(JSON.parse(body).timestamp).toBe(1_700_000_000);
    const signature = webhookSignature(body, 'secret');
    expect(signature).toBe('sha256=' + createHmac('sha256', 'secret').update(body).digest('hex'));
    expect(webhookSignature(body, 'other')).not.toBe(signature);
    const shifted = webhookBody({ ref: 'LPV1' }, 1_700_000_001);
    expect(webhookSignature(shifted, 'secret')).not.toBe(signature);
  });
});
