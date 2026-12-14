import { formatNumber } from './format';

/** Figures carried into the enquiry. Postcode and area only: no street address. */
export interface EnquiryFigures {
  postcode: string;
  area: string;
  roofType: string;
  kwp: string;
  annualGeneration: string;
  annualUse: string;
  year1Saving: string;
  costRange: string;
  battery: string;
  profile: string;
  shading: string;
}

export interface EnquiryDraft extends EnquiryFigures {
  showBattery: boolean;
}

export function emptyEnquiry(): EnquiryDraft {
  return {
    postcode: '',
    area: '',
    roofType: '',
    kwp: '',
    annualGeneration: '',
    annualUse: '',
    year1Saving: '',
    costRange: '',
    battery: '',
    profile: '',
    shading: '',
    showBattery: false,
  };
}

export function kiloWattPeak(kwp: number | null): string {
  if (kwp === null || !Number.isFinite(kwp)) return '';
  return `${formatNumber(kwp, 1)} kWp`;
}

export function kiloWattHours(kwh: number | null): string {
  if (kwh === null || !Number.isFinite(kwh)) return '';
  return `${formatNumber(kwh, 0)} kWh`;
}

/**
 * Map the result onto the enquiry fields. The object has no coordinates,
 * street address or contact details, and nothing here is written to a URL.
 */
export function buildEnquiryFigures(input: {
  postcode: string;
  area: string;
  roofType: string;
  kwp: number | null;
  annualGenerationKwh: number | null;
  annualUseKwh: number | null;
  year1Saving: string;
  costRange: string;
  batteryShown: boolean;
  batteryOn: boolean;
  batteryKwh: number | null;
  batteryOffLabel: string;
  profile: string;
  shading: string;
}): EnquiryDraft {
  const battery = !input.batteryShown
    ? ''
    : input.batteryOn && input.batteryKwh !== null && Number.isFinite(input.batteryKwh)
      ? `${formatNumber(input.batteryKwh, 0)} kWh`
      : input.batteryOffLabel;
  return {
    postcode: input.postcode.trim(),
    area: input.area.trim(),
    roofType: input.roofType.trim(),
    kwp: kiloWattPeak(input.kwp),
    annualGeneration: kiloWattHours(input.annualGenerationKwh),
    annualUse: kiloWattHours(input.annualUseKwh),
    year1Saving: input.year1Saving.trim(),
    costRange: input.costRange.trim(),
    battery,
    profile: input.profile.trim(),
    shading: input.shading.trim(),
    showBattery: input.batteryShown,
  };
}

/** The lead body. The page address is returned unchanged, with no query string added. */
export function enquirySubmission(pagePath: string, draft: EnquiryDraft): { url: string; body: { enquiry: EnquiryFigures } } {
  const hashAt = pagePath.indexOf('#');
  const withoutHash = hashAt >= 0 ? pagePath.slice(0, hashAt) : pagePath;
  const url = withoutHash.split('?')[0];
  return { url, body: { enquiry: enquiryBody(draft) } };
}

export function enquiryBody(draft: EnquiryDraft): EnquiryFigures {
  return {
    postcode: draft.postcode,
    area: draft.area,
    roofType: draft.roofType,
    kwp: draft.kwp,
    annualGeneration: draft.annualGeneration,
    annualUse: draft.annualUse,
    year1Saving: draft.year1Saving,
    costRange: draft.costRange,
    battery: draft.showBattery ? draft.battery : '',
    profile: draft.profile,
    shading: draft.shading,
  };
}

/** The line is shown only while annual use was left blank and the result assumed it. */
export function showUsageNudge(annualUse: string, loadAssumed: boolean): boolean {
  return loadAssumed && annualUse.trim() === '';
}

export interface JourneyStep {
  id: string;
  title: string;
  sentence: string;
  timing: string;
}

export interface VisibleJourneyStep {
  id: string;
  title: string;
  sentence: string;
  timing: string | null;
}

export const JOURNEY_IDS = ['survey', 'structure', 'halfhourly', 'proposal', 'grid', 'install'] as const;

export function mergeJourney(
  shipped: Record<string, { title: string; sentence: string }>,
  overrides: Array<{ id: string; sentence: string; timing: string }> | undefined,
): JourneyStep[] {
  const byId = new Map((overrides ?? []).map((step) => [step.id, step]));
  return JOURNEY_IDS.map((id) => {
    const copy = shipped[id] ?? { title: '', sentence: '' };
    const override = byId.get(id);
    const sentence = override?.sentence?.trim() || copy.sentence;
    return {
      id,
      title: copy.title.trim(),
      sentence: sentence.trim(),
      timing: override?.timing ?? '',
    };
  });
}

/** A blank timing is omitted. The step itself stays. */
export function visibleJourney(steps: JourneyStep[]): VisibleJourneyStep[] {
  return steps
    .filter((step) => step.title.trim() !== '' && step.sentence.trim() !== '')
    .map((step) => ({
      id: step.id,
      title: step.title.trim(),
      sentence: step.sentence.trim(),
      timing: step.timing.trim() === '' ? null : step.timing.trim(),
    }));
}

export interface SourceInput {
  id: string;
  label: string;
  source: string;
  checked: string;
}

export interface VisibleSource {
  id: string;
  label: string;
  source: string;
  checked: string | null;
}

/** A blank last-checked date is omitted. The source line stays. */
export function visibleSources(items: SourceInput[]): VisibleSource[] {
  return items
    .filter((item) => item.label.trim() !== '' && item.source.trim() !== '')
    .map((item) => ({
      id: item.id,
      label: item.label.trim(),
      source: item.source.trim(),
      checked: item.checked.trim() === '' ? null : item.checked.trim(),
    }));
}

export function sourceSentence(item: VisibleSource, checkedLine: (date: string) => string): string {
  if (item.checked === null) return `${item.label}: ${item.source}`;
  return `${item.label}: ${item.source}. ${checkedLine(item.checked)}`;
}

/** Default rates stay "default" until the visitor changes either box. */
export function rateSource(
  importRate: string,
  exportRate: string,
  defaultImport: string,
  defaultExport: string,
  enteredLabel: string,
  defaultLabel: string,
): string {
  const changed = (value: string, fallback: string) => value.trim() !== '' && value.trim() !== fallback.trim();
  return changed(importRate, defaultImport) || changed(exportRate, defaultExport) ? enteredLabel : defaultLabel;
}
