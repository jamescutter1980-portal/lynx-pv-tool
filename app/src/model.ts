import { assess, compassToPvgis, combineHalfYields, insetPolygon, layoutModules, longestEdgeBearing, moduleFromAssumptions, numberFrom, parsePvgis, planAreaM2, type AssumptionsFile, type Assessment, type ModuleSize, type ShadeLevel } from '../../core/src/index';
import type { PlaneDraft, ToolState } from './state';

export interface YieldQuery {
  lat: number;
  lon: number;
  peakpower: number;
  loss: number;
  angle: number;
  aspect: number;
  mountingplace: 'building' | 'free';
  pvtechchoice: 'crystSi';
  usehorizon: number;
}

export interface PlanePrep {
  draft: PlaneDraft;
  area: number | null;
  kwp: number | null;
  moduleCount: number | null;
  gapsLabel: 'none' | 'configured' | null;
  layoutStatus: string;
  query: YieldQuery | null;
  queries: YieldQuery[];
  suggestion: number | null;
  referenceOnly: boolean;
  /** Traced outlines are inset. A typed area is not reduced. */
  setback: 'none' | 'applied' | 'collapsed' | 'design-stage';
}

function pitched(mount: string): boolean {
  return mount.startsWith('pitched');
}

function numberOrNull(value: string): number | null {
  if (value.trim() === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function rateInPounds(value: string, usePence: boolean): number | null {
  const parsed = numberOrNull(value);
  if (parsed === null) {
    return null;
  }
  return usePence ? parsed / 100 : parsed;
}

/** A saved density wins. Otherwise the labelled working default in assumptions is used so generation can be shown. */
export function panelDensity(setting: number | null, assumptions: AssumptionsFile): { kwpPerM2: number | null; workingDefault: boolean } {
  if (setting !== null && setting > 0) {
    return { kwpPerM2: setting, workingDefault: false };
  }
  const working = numberFrom(assumptions, 'layout.workingKwpPerM2');
  if (working !== null && working > 0) {
    return { kwpPerM2: working, workingDefault: true };
  }
  return { kwpPerM2: null, workingDefault: false };
}

export function preparePlanes(
  state: ToolState,
  assumptions: AssumptionsFile,
  densityKwpPerM2: number | null = null,
  edgeSetbackM?: number | null,
): PlanePrep[] {
  const baseModule = moduleFromAssumptions(
    numberFrom(assumptions, 'module.widthMm'),
    numberFrom(assumptions, 'module.heightMm'),
    numberFrom(assumptions, 'module.wattPeak'),
    numberFrom(assumptions, 'module.gapXMm'),
    numberFrom(assumptions, 'module.gapYMm'),
  );
  const guard = numberFrom(assumptions, 'layout.performanceGuardCells') ?? 20000;
  const loss = numberOrNull(state.lossPercent) ?? numberFrom(assumptions, 'pvgis.lossPercent');
  const tech = 'crystSi' as const;
  const horizon = numberFrom(assumptions, 'pvgis.useHorizon') ?? 1;
  const userTotal = numberOrNull(state.userKwp);
  const setback = edgeSetbackM === undefined ? numberFrom(assumptions, 'layout.edgeSetbackM') : edgeSetbackM;
  const areas = state.planes.map((plane) => (plane.mode === 'draw' && plane.vertices.length >= 3 ? planAreaM2(plane.vertices) : numberOrNull(plane.typedArea)));
  const areaSum = areas.reduce<number>((sum, value) => sum + (value ?? 0), 0);

  return state.planes.map((plane, index) => {
    const gross = areas[index];
    const ring = plane.mode === 'draw' && plane.vertices.length >= 3 ? plane.vertices : null;
    const eastWest = !pitched(plane.mount) && plane.flatLayout === 'eastWest';
    const module = flatModule(baseModule, assumptions, !pitched(plane.mount), eastWest);
    let area = gross;
    let layoutRing = ring;
    let setbackStatus: PlanePrep['setback'] = 'none';
    if (ring && setback !== null && setback > 0) {
      const inset = insetPolygon(ring, setback);
      if (inset.status === 'collapsed') {
        area = null;
        layoutRing = null;
        setbackStatus = 'collapsed';
      } else if (inset.status === 'applied') {
        area = inset.areaM2;
        layoutRing = inset.ring;
        setbackStatus = 'applied';
      }
    } else if (!ring && gross !== null && gross > 0 && setback !== null && setback > 0) {
      setbackStatus = 'design-stage';
    }
    const layout = layoutRing ? layoutModules(layoutRing, [], numberOrNull(plane.orientation) ?? 180, module, guard) : null;
    let kwp = layout && layout.kwp !== null ? layout.kwp : null;
    if (kwp === null && userTotal !== null && userTotal > 0 && area && areaSum > 0) {
      kwp = state.planes.length === 1 ? userTotal : userTotal * (area / areaSum);
    }
    if ((kwp === null || kwp <= 0) && densityKwpPerM2 !== null && densityKwpPerM2 > 0 && area && area > 0) {
      kwp = area * densityKwpPerM2;
    }
    const pitch = numberOrNull(plane.pitch);
    const orientation = numberOrNull(plane.orientation);
    const mountValue = pitched(plane.mount) ? assumptions.assumptions['mounting.pitched']?.value : assumptions.assumptions['mounting.flat']?.value;
    const mounting = mountValue === 'free' || mountValue === 'building' ? mountValue : null;
    const sizeKnown = kwp !== null && kwp > 0;
    const peak = sizeKnown && kwp !== null ? kwp : 1;
    const baseQuery: YieldQuery | null =
      state.lat !== null && state.lon !== null && pitch !== null && loss !== null && mounting && plane.mount && (eastWest || orientation !== null)
        ? {
            lat: state.lat,
            lon: state.lon,
            peakpower: peak,
            loss,
            angle: pitch,
            aspect: compassToPvgis(orientation ?? 180),
            mountingplace: mounting,
            pvtechchoice: tech,
            usehorizon: horizon,
          }
        : null;
    const queries = eastWest && baseQuery
      ? [yieldQuery(baseQuery, peak / 2, compassToPvgis(90)), yieldQuery(baseQuery, peak / 2, compassToPvgis(270))]
      : baseQuery
        ? [baseQuery]
        : [];
    const query = queries[0] ?? null;
    return {
      draft: plane,
      area,
      kwp: sizeKnown ? kwp : null,
      moduleCount: layout?.count ?? null,
      gapsLabel: layout?.gapsLabel ?? null,
      layoutStatus: layout?.status ?? (module ? 'no_geometry' : 'module_unconfigured'),
      query,
      queries,
      suggestion: ring ? longestEdgeBearing(ring) : null,
      referenceOnly: query !== null && !sizeKnown,
      setback: setbackStatus,
    };
  });
}

function yieldQuery(base: YieldQuery, peakpower: number, aspect: number): YieldQuery {
  return { ...base, peakpower, aspect };
}

/** Row spacing is applied once a module size exists. Until then the density sets the system size. */
function flatModule(module: ModuleSize | null, assumptions: AssumptionsFile, flat: boolean, eastWest: boolean): ModuleSize | null {
  if (!module || !flat) return module;
  const mm = (key: string) => {
    const value = numberFrom(assumptions, key);
    return value !== null && value > 0 ? value / 1000 : module.gapYM;
  };
  if (eastWest) {
    return {
      ...module,
      gapXM: mm('layout.flatEastWestSpacingMm'),
      gapYM: mm('layout.flatEastWestLongEdgeMm'),
    };
  }
  return { ...module, gapYM: mm('layout.flatSouthRowGapMm') };
}

/** Turn one east half and one west half back into a single plane yield. */
export function collapsePlaneYields(prepared: PlanePrep[], rows: Array<Record<string, unknown> | null>): Array<Record<string, unknown> | null> {
  const out: Array<Record<string, unknown> | null> = [];
  let cursor = 0;
  for (const plane of prepared) {
    const count = Math.max(plane.queries.length, 1);
    const slice = rows.slice(cursor, cursor + (plane.queries.length === 0 ? 0 : count));
    cursor += plane.queries.length;
    if (plane.queries.length === 2) {
      const east = parsePvgis(slice[0]);
      const west = parsePvgis(slice[1]);
      out.push(east && west ? { ...combineHalfYields(east, west) } : null);
    } else {
      out.push(slice[0] ?? null);
    }
  }
  return out;
}

/** Unknown near shading does not stop the estimate. No adjustment is applied instead. */
export function shadeBlocks(_state: ToolState, _assumptions: AssumptionsFile): boolean {
  return false;
}

export interface UsageDefaults {
  daysPerWeek: number;
  hourStart: number;
  hourEnd: number;
  weekendPercent: number;
}

export function usageDefaultsFrom(assumptions: AssumptionsFile, overrides?: Partial<UsageDefaults> | null): UsageDefaults {
  return {
    daysPerWeek: overrides?.daysPerWeek ?? numberFrom(assumptions, 'profile.defaultDaysPerWeek') ?? 5,
    hourStart: overrides?.hourStart ?? numberFrom(assumptions, 'profile.defaultHourStart') ?? 8,
    hourEnd: overrides?.hourEnd ?? numberFrom(assumptions, 'profile.defaultHourEnd') ?? 18,
    weekendPercent: overrides?.weekendPercent ?? numberFrom(assumptions, 'profile.defaultWeekendPercent') ?? 0,
  };
}

export function annualLoad(state: ToolState): { kwh: number | null; source: 'entered' | 'derived' | null } {
  const entered = numberOrNull(state.annualKwh);
  if (entered !== null && entered > 0) {
    return { kwh: entered, source: 'entered' };
  }
  const spend = numberOrNull(state.annualSpend);
  const rate = rateInPounds(state.importRate, state.usePence);
  if (spend !== null && spend > 0 && rate !== null && rate > 0) {
    return { kwh: spend / rate, source: 'derived' };
  }
  return { kwh: null, source: null };
}

export function buildAssessment(
  state: ToolState,
  assumptions: AssumptionsFile,
  yields: Array<Record<string, unknown> | null>,
  flags: { showPayback: boolean; showCarbon: boolean },
  densityKwpPerM2: number | null = null,
  usageOverride?: Partial<UsageDefaults> & { nearShadeNone?: number | null; exportShare?: number | null; edgeSetbackM?: number | null },
): Assessment {
  const usage = usageDefaultsFrom(assumptions, usageOverride);
  const shade = usageOverride?.nearShadeNone;
  const file = shade === null || shade === undefined || !Number.isFinite(shade)
    ? assumptions
    : {
        ...assumptions,
        assumptions: {
          ...assumptions.assumptions,
          'shading.notAssessed': {
            ...(assumptions.assumptions['shading.notAssessed'] ?? {
              value: shade,
              unit: 'factor',
              source: '',
              sourceUrl: null,
              retrieved: null,
              status: 'tbc' as const,
              approvedBy: null,
            }),
            value: shade,
          },
        },
      };
  const prepared = preparePlanes(state, file, densityKwpPerM2, usageOverride?.edgeSetbackM);
  const load = annualLoad(state);
  return assess({
    assumptions: file,
    planes: prepared.map((plane, index) => ({
      mount: pitched(plane.draft.mount) ? 'pitched' : 'flat',
      pitchDeg: numberOrNull(plane.draft.pitch),
      compassDeg: numberOrNull(plane.draft.orientation),
      shading: plane.draft.shading as ShadeLevel,
      ring: plane.draft.mode === 'draw' ? plane.draft.vertices : null,
      typedAreaM2: plane.draft.mode === 'type' ? numberOrNull(plane.draft.typedArea) : plane.area,
      exclusions: [],
      kwp: plane.referenceOnly ? null : plane.kwp,
      moduleCount: plane.layoutStatus === 'module_unconfigured' ? null : plane.moduleCount,
      referenceOnly: plane.referenceOnly,
      pvgis: yields[index] ?? null,
    })),
    latitude: state.lat,
    annualLoadKwh: load.kwh,
    importRate: rateInPounds(state.importRate, state.usePence),
    exportRate: state.exportRate.trim() === '' ? 0 : rateInPounds(state.exportRate, state.usePence),
    daysPerWeek: numberOrNull(state.daysPerWeek) ?? usage.daysPerWeek,
    hourStart: numberOrNull(state.hourStart) ?? usage.hourStart,
    hourEnd: numberOrNull(state.hourEnd) ?? usage.hourEnd,
    weekendUsePercent: numberOrNull(state.weekendUsePercent) ?? usage.weekendPercent,
    exportShare: usageOverride?.exportShare === undefined ? numberFrom(file, 'profile.exportShare') : usageOverride.exportShare,
    userCapex: numberOrNull(state.userCapex),
    showPayback: flags.showPayback,
    showCarbon: flags.showCarbon,
  });
}
