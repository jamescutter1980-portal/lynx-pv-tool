import { numberFrom, type AssumptionsFile } from './assumptions';
import { fixedExportSplit, typicalDayBalance, type BalanceResult } from './balance';
import { rateConfidence, type ConfidenceResult } from './confidence';
import { resolvePayback } from './finance';
import { yearOne } from './finance';
import { describeArea } from './geometry';
import { ONE, ZERO } from './math';
import { applyNearShade, parsePvgis, specificYield, type ShadeFactors, type ShadeLevel } from './yield';

export interface PlaneAssessmentInput {
  mount: 'pitched' | 'flat';
  pitchDeg: number | null;
  compassDeg: number | null;
  shading: ShadeLevel;
  ring: Array<[number, number]> | null;
  typedAreaM2: number | null;
  exclusions: Array<Array<[number, number]>>;
  kwp: number | null;
  moduleCount: number | null;
  /** PVGIS was called at 1 kWp because the system size is not known. E_y is a specific yield, not the site total. */
  referenceOnly?: boolean;
  pvgis: unknown;
}

export interface Assessment {
  planM2: number;
  slopeM2: number | null;
  allowance: 'none' | 'applied' | 'unconfirmed';
  kwp: number | null;
  moduleCount: number | null;
  annualKwh: number | null;
  annualLow: number | null;
  annualHigh: number | null;
  specificYield: number | null;
  monthlyKwh: number[] | null;
  shadeBlocked: boolean;
  radiationDb: string;
  yearMin: number | null;
  yearMax: number | null;
  balance: BalanceResult | null;
  /** Annual use was not entered, so the used-on-site split assumes use equals generation. */
  loadAssumed: boolean;
  importSaving: number | null;
  exportIncome: number | null;
  year1Benefit: number | null;
  paybackMode: 'hidden' | 'user' | 'bands';
  paybackYears: number | null;
  carbonHidden: boolean;
  lifetimeHidden: boolean;
  omHidden: boolean;
  confidence: ConfidenceResult;
}

function shadeFactors(file: AssumptionsFile): ShadeFactors {
  return {
    not_assessed: numberFrom(file, 'shading.notAssessed'),
    little: numberFrom(file, 'shading.little'),
    some: numberFrom(file, 'shading.some'),
    significant: numberFrom(file, 'shading.significant'),
  };
}

export function assess(input: {
  assumptions: AssumptionsFile;
  planes: PlaneAssessmentInput[];
  latitude: number | null;
  annualLoadKwh: number | null;
  importRate: number | null;
  exportRate: number | null;
  daysPerWeek: number | null;
  hourStart: number | null;
  hourEnd: number | null;
  weekendUsePercent: number | null;
  /** Fraction of generation that is exported. When set, it replaces the day-by-day split. */
  exportShare?: number | null;
  userCapex: number | null;
  showPayback: boolean;
  showCarbon: boolean;
}): Assessment {
  const factors = shadeFactors(input.assumptions);
  const edge = numberFrom(input.assumptions, 'layout.edgeSetbackM');
  let plan = ZERO;
  let slope = ZERO;
  let slopeKnown = true;
  let allowance: Assessment['allowance'] = 'none';
  let kwp = ZERO;
  let kwpKnown = true;
  let modules = ZERO;
  let modulesKnown = true;
  let annual = ZERO;
  let annualKnown = true;
  let sd = ZERO;
  let sdKnown = true;
  let shadeBlocked = false;
  const monthly = [ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO, ZERO];
  let monthlyKnown = true;
  let radiationDb = '';
  let yearMin: number | null = null;
  let yearMax: number | null = null;
  let referenceSpecific = ZERO;
  let referenceCount = ZERO;
  let drawn = false;
  let orientationSet = input.planes.length > ZERO;

  for (const plane of input.planes) {
    const area = describeArea(plane.ring, plane.typedAreaM2, plane.pitchDeg ?? ZERO, edge);
    plan += area.planM2;
    if (area.slopeM2 === null) {
      slopeKnown = false;
    } else {
      slope += area.slopeM2;
    }
    if (area.allowance === 'unconfirmed') {
      allowance = 'unconfirmed';
    }
    if (plane.ring && plane.ring.length > ZERO) {
      drawn = true;
    }
    if (plane.pitchDeg === null || plane.compassDeg === null) {
      orientationSet = false;
    }
    if (plane.kwp === null) {
      kwpKnown = false;
    } else {
      kwp += plane.kwp;
    }
    if (plane.moduleCount === null) {
      modulesKnown = false;
    } else {
      modules += plane.moduleCount;
    }
    if (plane.pvgis === null || plane.pvgis === undefined) {
      annualKnown = false;
      sdKnown = false;
      monthlyKnown = false;
      continue;
    }
    const parsed = parsePvgis(plane.pvgis);
    if (!parsed) {
      annualKnown = false;
      sdKnown = false;
      monthlyKnown = false;
      continue;
    }
    const adjusted = applyNearShade(parsed.eY, plane.shading, factors);
    if (adjusted.blocked || adjusted.kwh === null || adjusted.factor === null) {
      shadeBlocked = true;
      annualKnown = false;
      sdKnown = false;
      monthlyKnown = false;
      continue;
    }
    if (plane.kwp === null || plane.referenceOnly) {
      kwpKnown = false;
      annualKnown = false;
      monthlyKnown = false;
      referenceSpecific += adjusted.kwh;
      referenceCount += ONE;
      radiationDb = parsed.radiationDb || radiationDb;
      yearMin = parsed.yearMin;
      yearMax = parsed.yearMax;
      continue;
    }
    annual += adjusted.kwh;
    if (parsed.sdY === null) {
      sdKnown = false;
    } else {
      sd += parsed.sdY * adjusted.factor;
    }
    if (parsed.monthly.length === ZERO) {
      monthlyKnown = false;
    } else {
      parsed.monthly.forEach((value, index) => {
        monthly[index] += value * (adjusted.factor ?? ONE);
      });
    }
    radiationDb = parsed.radiationDb || radiationDb;
    yearMin = parsed.yearMin;
    yearMax = parsed.yearMax;
  }

  const annualKwh = input.planes.length === ZERO || !kwpKnown || !annualKnown || shadeBlocked ? null : annual;
  const specificFromSystem = annualKwh !== null && kwp > ZERO ? specificYield(annualKwh, kwp) : null;
  const specificFromReference = referenceCount > ZERO && !shadeBlocked ? referenceSpecific / referenceCount : null;
  const specific = specificFromSystem ?? specificFromReference;
  const loadKwh = input.annualLoadKwh ?? annualKwh;
  const loadAssumed = input.annualLoadKwh === null && loadKwh !== null;
  const patternReady =
    loadKwh !== null &&
    input.daysPerWeek !== null &&
    input.hourStart !== null &&
    input.hourEnd !== null &&
    input.weekendUsePercent !== null &&
    input.latitude !== null &&
    monthlyKnown &&
    annualKwh !== null;

  const hourly = patternReady
    ? typicalDayBalance({
        monthlyGenerationKwh: monthly,
        annualGenerationKwh: annualKwh as number,
        annualLoadKwh: loadKwh as number,
        latitudeDeg: input.latitude as number,
        pattern: {
          daysPerWeek: input.daysPerWeek as number,
          hourStart: input.hourStart as number,
          hourEnd: input.hourEnd as number,
          weekendUsePercent: input.weekendUsePercent as number,
        },
        baseLoadFraction: numberFrom(input.assumptions, 'profile.baseLoadFraction'),
        dayToDaySpread: null,
      })
    : null;
  const exportShare = input.exportShare === undefined ? numberFrom(input.assumptions, 'profile.exportShare') : input.exportShare;
  const fixed = hourly && exportShare !== null ? fixedExportSplit(hourly.generationKwh, exportShare) : null;
  const balance = hourly && fixed
    ? { ...hourly, method: 'fixed-export-share' as const, selfConsumedKwh: fixed.selfConsumedKwh, exportedKwh: fixed.exportedKwh }
    : hourly;

  const money =
    balance && input.importRate !== null
      ? yearOne({
          selfConsumedKwh: balance.selfConsumedKwh,
          exportedKwh: balance.exportedKwh,
          importRate: input.importRate,
          exportRate: input.exportRate ?? ZERO,
          omCost: numberFrom(input.assumptions, 'om.annualCost'),
        })
      : null;

  const payback = resolvePayback({
    userCapex: input.userCapex,
    bandPerKwp: numberFrom(input.assumptions, 'capex.bands'),
    kwp: kwpKnown ? kwp : null,
    showPayback: input.showPayback,
    year1Benefit: money ? money.benefit : null,
  });

  const shadingApplied = input.planes.some((plane) => plane.shading !== 'not_assessed') && !shadeBlocked && annualKnown;

  return {
    planM2: plan,
    slopeM2: slopeKnown ? slope : null,
    allowance: edge === null ? 'none' : allowance,
    kwp: kwpKnown && input.planes.length > ZERO ? kwp : null,
    moduleCount: modulesKnown && input.planes.length > ZERO ? modules : null,
    annualKwh,
    annualLow: annualKwh !== null && sdKnown ? annualKwh - sd : null,
    annualHigh: annualKwh !== null && sdKnown ? annualKwh + sd : null,
    specificYield: specific,
    monthlyKwh: monthlyKnown && annualKwh !== null ? monthly.slice() : null,
    shadeBlocked,
    radiationDb,
    yearMin,
    yearMax,
    balance,
    loadAssumed,
    importSaving: money ? money.importSaving : null,
    exportIncome: money ? money.exportIncome : null,
    year1Benefit: money ? money.benefit : null,
    paybackMode: payback.mode === 'bands' || payback.mode === 'user' ? payback.mode : 'hidden',
    paybackYears: payback.years,
    carbonHidden: !input.showCarbon || numberFrom(input.assumptions, 'carbon.factor') === null,
    lifetimeHidden: numberFrom(input.assumptions, 'lifetime.years') === null || numberFrom(input.assumptions, 'module.degradation') === null,
    omHidden: numberFrom(input.assumptions, 'om.annualCost') === null,
    confidence: rateConfidence({
      drawnGeometry: drawn,
      pitchAndOrientationSet: orientationSet,
      shadingFactorApplied: shadingApplied,
      userCapexEntered: input.userCapex !== null && input.userCapex > ZERO,
      goodAt: numberFrom(input.assumptions, 'confidence.pointsForGood'),
      strongAt: numberFrom(input.assumptions, 'confidence.pointsForStrong'),
    }),
  };
}
