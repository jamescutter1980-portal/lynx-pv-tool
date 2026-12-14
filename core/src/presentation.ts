import { numberFrom, usableString, type AssumptionsFile } from './assumptions';
import { PERCENT } from './math';

export type AssumptionLineId = 'losses' | 'technology' | 'horizon' | 'pitched' | 'flat' | 'escalation' | 'carbon' | 'unset' | 'module' | 'exportShare' | 'grid' | 'flatSouth' | 'flatEastWest' | 'halfHourly' | 'density' | 'systemLife';

export interface AssumptionLine {
  id: AssumptionLineId;
  value: number | null;
  text?: string;
  extra?: number | null;
}

/** Plain-language assumption rows. Identifiers here are copy keys, never shown to a visitor. */
export function assumptionLines(file: AssumptionsFile): AssumptionLine[] {
  const lines: AssumptionLine[] = [];
  const loss = numberFrom(file, 'pvgis.lossPercent');
  if (loss !== null) {
    lines.push({ id: 'losses', value: loss });
  }
  if (usableString(file.assumptions['pvgis.technology'])) {
    lines.push({ id: 'technology', value: null });
  }
  lines.push({ id: 'horizon', value: null });
  if (usableString(file.assumptions['mounting.pitched'])) {
    lines.push({ id: 'pitched', value: null });
  }
  if (usableString(file.assumptions['mounting.flat'])) {
    lines.push({ id: 'flat', value: null });
  }
  const escalation = numberFrom(file, 'tariff.escalation');
  if (escalation !== null) {
    lines.push({ id: 'escalation', value: escalation });
  }
  const carbon = numberFrom(file, 'carbon.factor');
  if (carbon !== null) {
    lines.push({ id: 'carbon', value: carbon });
  }
  const density = numberFrom(file, 'layout.workingKwpPerM2');
  if (density !== null) {
    lines.push({ id: 'density', value: density });
  }
  const moduleName = usableString(file.assumptions['module.name']);
  const moduleWatt = numberFrom(file, 'module.wattPeak');
  if (moduleName && moduleWatt !== null) {
    lines.push({ id: 'module', value: moduleWatt, text: moduleName });
  }
  const exportShare = numberFrom(file, 'profile.exportShare');
  if (exportShare !== null) {
    lines.push({ id: 'exportShare', value: Math.round(exportShare * PERCENT) });
  }
  lines.push({ id: 'grid', value: null });
  lines.push({ id: 'halfHourly', value: null });
  lines.push({ id: 'systemLife', value: null });
  const flatTilt = numberFrom(file, 'layout.flatTiltSouthDeg');
  const southGap = numberFrom(file, 'layout.flatSouthRowGapMm');
  if (flatTilt !== null && southGap !== null) {
    lines.push({ id: 'flatSouth', value: flatTilt, extra: southGap });
  }
  const eastWestGap = numberFrom(file, 'layout.flatEastWestSpacingMm');
  const longEdge = numberFrom(file, 'layout.flatEastWestLongEdgeMm');
  if (flatTilt !== null && eastWestGap !== null && longEdge !== null) {
    lines.push({ id: 'flatEastWest', value: eastWestGap, extra: longEdge, text: flatTilt === null ? '' : String(flatTilt) });
  }
  const setback = numberFrom(file, 'layout.edgeSetbackM');
  const unset = ['module.widthMm', 'capex.bands', 'shading.little'];
  if (unset.some((key) => numberFrom(file, key) === null)) {
    lines.push({ id: 'unset', value: setback });
  }
  return lines;
}
