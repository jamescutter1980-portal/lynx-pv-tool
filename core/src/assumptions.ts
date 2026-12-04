export type AssumptionStatus = 'confirmed' | 'tbc';

export interface AssumptionEntry {
  value: number | string | null;
  unit?: string;
  source: string;
  sourceUrl?: string | null;
  retrieved?: string | null;
  status: AssumptionStatus;
  approvedBy?: string | null;
}

export interface AssumptionsFile {
  version: string;
  assumptions: Record<string, AssumptionEntry>;
}

export function isUnavailable(entry: AssumptionEntry | undefined): boolean {
  if (!entry) {
    return true;
  }
  return entry.value === null || entry.value === undefined;
}

export function usableNumber(entry: AssumptionEntry | undefined): number | null {
  if (!entry || entry.value === null || entry.value === undefined) {
    return null;
  }
  if (typeof entry.value === 'number' && Number.isFinite(entry.value)) {
    return entry.value;
  }
  if (typeof entry.value === 'string' && entry.value.trim() !== '') {
    const parsed = Number(entry.value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

export function usableString(entry: AssumptionEntry | undefined): string | null {
  if (!entry || entry.value === null || entry.value === undefined) {
    return null;
  }
  if (typeof entry.value === 'string' && entry.value.trim() !== '') {
    return entry.value;
  }
  if (typeof entry.value === 'number' && Number.isFinite(entry.value)) {
    return String(entry.value);
  }
  return null;
}

export function numberFrom(file: AssumptionsFile, key: string): number | null {
  return usableNumber(file.assumptions[key]);
}

export function mergeAssumptions(shipped: AssumptionsFile, overrides: Record<string, AssumptionEntry> | null | undefined): AssumptionsFile {
  const assumptions: Record<string, AssumptionEntry> = { ...shipped.assumptions };
  if (!overrides) {
    return { version: shipped.version, assumptions };
  }
  for (const key of Object.keys(overrides)) {
    if (!assumptions[key]) {
      continue;
    }
    const next = overrides[key];
    if (!next || typeof next !== 'object') {
      continue;
    }
    assumptions[key] = {
      ...assumptions[key],
      ...next,
      value: next.value === undefined ? assumptions[key].value : next.value,
    };
  }
  return { version: shipped.version, assumptions };
}
