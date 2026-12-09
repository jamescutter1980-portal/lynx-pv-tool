/** @vitest-environment happy-dom */
import { h, render } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import copyFile from '../../lynx-pv-tool/copy/en-GB.json';
import { DayChart, MonthlyChart, dayBands, monthlyMoney, prefersReducedMotion, splitShare, type ChartRow } from './charts';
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
});

describe('reduced motion', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('skips the bar rise when the visitor prefers reduced motion', () => {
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
    render(h(MonthlyChart, { title: 'Monthly', values: [10, 20], labels: ['Jan', 'Jun'], copy }), root);
    expect(root.querySelectorAll('.lss-pvf-rise').length).toBe(0);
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
