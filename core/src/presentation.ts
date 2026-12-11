import { numberFrom, usableString, type AssumptionsFile } from './assumptions';

export type AssumptionLineId = 'losses' | 'technology' | 'horizon' | 'pitched' | 'flat' | 'escalation' | 'carbon' | 'unset';

export interface AssumptionLine {
  id: AssumptionLineId;
  value: number | null;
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
  const unset = ['module.wattPeak', 'module.widthMm', 'layout.edgeSetbackM', 'capex.bands', 'shading.little'];
  if (unset.some((key) => numberFrom(file, key) === null)) {
    lines.push({ id: 'unset', value: null });
  }
  return lines;
}
