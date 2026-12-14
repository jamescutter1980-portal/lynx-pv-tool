import { describe, expect, it } from 'vitest';
import { indicativeCostText, shownSplit, shownYear1 } from './resultFigures';

describe('shared result figures', () => {
  const balance = { balanceSelf: 8743, balanceExport: 7639 };

  it('uses the quote split for every view, and the balance only before a quote exists', () => {
    expect(shownSplit({
      ...balance,
      quoteSelf: 9406,
      quoteExport: 6976,
      batteryOn: false,
      batterySelf: 10000,
      batteryExport: 6382,
    })).toEqual({ selfKwh: 9406, exportKwh: 6976 });
    expect(shownSplit({
      ...balance,
      quoteSelf: null,
      quoteExport: null,
      batteryOn: false,
      batterySelf: null,
      batteryExport: null,
    })).toEqual({ selfKwh: 8743, exportKwh: 7639 });
  });

  it('uses the battery split only while that view is on', () => {
    expect(shownSplit({
      ...balance,
      quoteSelf: 9406,
      quoteExport: 6976,
      batteryOn: true,
      batterySelf: 10000,
      batteryExport: 6382,
    })).toEqual({ selfKwh: 10000, exportKwh: 6382 });
  });

  it('uses one year-1 string, the quote figure unless the battery view is on', () => {
    expect(shownYear1('£3,261', false, '£3,371')).toBe('£3,261');
    expect(shownYear1('£3,261', true, '£3,371')).toBe('£3,371');
    expect(shownYear1('£3,261', true, null)).toBe('£3,261');
    expect(shownYear1(null, false, null)).toBeNull();
  });

  it('shows the indicative cost range and hides the heading when there is no cost', () => {
    expect(indicativeCostText('Indicative cost', '£12,960 to £15,840')).toBe('Indicative cost: £12,960 to £15,840');
    expect(indicativeCostText('Indicative cost', null)).toBeNull();
    expect(indicativeCostText('Indicative cost', '   ')).toBeNull();
  });
});