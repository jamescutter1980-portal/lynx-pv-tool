export interface ShownSplit {
  selfKwh: number | null;
  exportKwh: number | null;
}

/**
 * One used-on-site and export pair for the cards and the dark panel.
 * The quote split wins over the hourly balance. A battery view replaces both
 * only while that view is the one on screen.
 */
export function shownSplit(input: {
  balanceSelf: number | null;
  balanceExport: number | null;
  quoteSelf: number | null;
  quoteExport: number | null;
  batteryOn: boolean;
  batterySelf: number | null;
  batteryExport: number | null;
}): ShownSplit {
  if (input.batteryOn && input.batterySelf !== null && input.batteryExport !== null) {
    return { selfKwh: input.batterySelf, exportKwh: input.batteryExport };
  }
  if (input.quoteSelf !== null && input.quoteExport !== null) {
    return { selfKwh: input.quoteSelf, exportKwh: input.quoteExport };
  }
  return { selfKwh: input.balanceSelf, exportKwh: input.balanceExport };
}

/** The headline year-1 figure. The quote's formatted saving, or the battery view's when that view is on. */
export function shownYear1(quoteYear1: string | null, batteryOn: boolean, batteryYear1: string | null): string | null {
  if (batteryOn && batteryYear1) return batteryYear1;
  return quoteYear1;
}

/** The indicative-cost line. Hidden when there is no cost. */
export function indicativeCostText(label: string, range: string | null): string | null {
  if (range === null || range.trim() === '') return null;
  return `${label}: ${range}`;
}
