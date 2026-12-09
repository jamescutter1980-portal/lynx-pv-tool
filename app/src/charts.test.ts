/** @vitest-environment happy-dom */
import { h, render } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import { DayChart, MonthlyChart, barFrontHeight, dayBands, elementInView, monthlyMoney, niceTicks, prefersReducedMotion, splitShare, year1Parts, type ChartRow } from './charts';
import type { CopyTree } from './i18n';

const copy = copyFile as CopyTree;
const rows: ChartRow[] = [
  { label: 'Jan', generation: 100, load: 80 },
  { label: 'Jun', generation: 200, load: 40 },
];

describe('chart mapping', () => {
  it('turns monthly generation and use into pounds with the rates already in use', () => {
    expect(monthlyMoney(rows, 0.28, 0.09)).toEqual([80 * 0.28 + 20 * 0.09, 40 * 0.28 + 160 * 0.09]);
  });

  it('splits a day into on-site use and export', () => {
    expect(dayBands(rows)).toEqual([
      { generation: 100, use: 80, self: 80, exported: 20 },
      { generation: 200, use: 40, self: 40, exported: 160 },
    ]);
  });

  it('reports the self-consumed share of generation', () => {
    expect(splitShare(60, 40)).toEqual({ selfPct: 60, exportPct: 40 });
    expect(splitShare(0, 0)).toEqual({ selfPct: 0, exportPct: 0 });
  });

  it('uses the same year-1 saving for the headline and the self-consumed plus export pounds', () => {
    const selfKwh = 8794.544776772185;
    const exportKwh = 7587.075223227818;
    const parts = year1Parts(selfKwh, exportKwh, 0.28, 0.09);
    expect(parts.total).toBeCloseTo(selfKwh * 0.28 + exportKwh * 0.09, 6);
    expect(parts.selfRounded + parts.exportRounded).toBe(parts.totalRounded);
  });

  it('labels axes with rounded steps', () => {
    expect(niceTicks(2098)).toEqual([0, 500, 1000, 1500, 2000, 2500]);
  });
});

describe('reduced motion', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('shows the final bar heights immediately when motion is reduced', () => {
    window.matchMedia = ((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
      onchange: null,
    })) as unknown as typeof window.matchMedia;
    expect(prefersReducedMotion()).toBe(true);
    const root = document.createElement('div');
    document.body.append(root);
    render(h(MonthlyChart, { title: 'Monthly', values: [100, 200], labels: ['Jan', 'Jun'], copy }), root);
    expect(root.querySelector('.lss-pvf-motion')).toBeNull();
    expect(root.textContent).toContain('200');
    const scales = [...root.querySelectorAll('.lss-pvf-bar-3d')].map((node) => Number((node as HTMLElement).dataset.scale));
    expect(scales[1]).toBeCloseTo(scales[0] * 2, 5);
    expect(barFrontHeight(100, 200, 188)).toBeCloseTo(94, 5);
    expect(barFrontHeight(200, 200, 188)).toBeCloseTo(188, 5);
  });

  it('starts the entrance when the chart is already in view', async () => {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
      onchange: null,
    })) as unknown as typeof window.matchMedia;
    const rect = { top: 20, left: 10, bottom: 240, right: 400, width: 390, height: 220, x: 10, y: 20, toJSON: () => ({}) };
    HTMLElement.prototype.getBoundingClientRect = () => rect as DOMRect;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    };
    expect(elementInView(rect, { width: 390, height: 800 })).toBe(true);
    expect(prefersReducedMotion()).toBe(false);
    const root = document.createElement('div');
    document.body.append(root);
    render(h(MonthlyChart, { title: 'Monthly', values: [100, 200], labels: ['Jan', 'Jun'], copy }), root);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(root.querySelector('.lss-pvf-motion.is-in')).not.toBeNull();
    expect(root.textContent).toContain('200');
    const scales = [...root.querySelectorAll('.lss-pvf-bar-3d')].map((node) => Number((node as HTMLElement).dataset.scale));
    expect(scales[1]).toBeCloseTo(scales[0] * 2, 5);
  });

  it('keeps a summer and winter control on the daily chart', () => {
    const root = document.createElement('div');
    document.body.append(root);
    render(h(DayChart, {
      title: 'Day',
      summary: 'A typical day',
      summer: rows,
      winter: [{ label: '0', generation: 1, load: 2 }],
      copy,
    }), root);
    expect(root.textContent).toContain('June');
    expect(root.textContent).toContain('December');
  });
});
