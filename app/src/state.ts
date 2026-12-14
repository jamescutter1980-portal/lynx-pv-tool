import { emptyEnquiry, type EnquiryDraft } from './enquiry';

export interface PlaneDraft {
  id: string;
  mode: 'type' | 'draw';
  typedArea: string;
  mount: string;
  pitch: string;
  orientation: string;
  shading: 'not_assessed' | 'little' | 'some' | 'significant';
  vertices: Array<[number, number]>;
  outlineClosed: boolean;
  /** Flat roofs only. South-facing or east/west, both at the flat-roof pitch. */
  flatLayout?: 'south' | 'eastWest';
  /** Recorded with the lead. It does not change generation. */
  roofShading?: 'none' | 'partial' | 'full';
}

export interface ToolState {
  step: number;
  siteName: string;
  postcode: string;
  lat: number | null;
  lon: number | null;
  country: string;
  adminDistrict: string;
  siteType: string;
  pinConfirmed: boolean;
  locationSkipped: boolean;
  sampleNote: string;
  planes: PlaneDraft[];
  annualKwh: string;
  annualSpend: string;
  importRate: string;
  exportRate: string;
  usePence: boolean;
  daysPerWeek: string;
  hourStart: string;
  hourEnd: string;
  weekendUsePercent: string;
  operatingProfile: 'weekday' | 'always' | 'sevenday' | 'domestic';
  sizing: 'roof' | 'match';
  kMatch: string;
  lossPercent: string;
  userKwp: string;
  userCapex: string;
  ppaNeeded: '' | 'yes' | 'no';
  batteryOn: boolean;
  batteryKwh: string;
  batteryAsked: boolean;
  batteryMode: 'pv' | 'battery';
  enquiry: EnquiryDraft;
  enquiryTouched: boolean;
  lead: {
    name: string;
    organisation: string;
    role: string;
    email: string;
    phone: string;
    timescale: string;
    interests: string[];
    message: string;
    marketing: boolean;
    nzc: boolean;
    honeypot: string;
    renderedAt: number;
    formToken: string;
    turnstileToken: string;
  };
  ref: string;
}

export type RoofShading = 'none' | 'partial' | 'full';

export function roofShadingOf(value: string | undefined): RoofShading {
  return value === 'partial' || value === 'full' ? value : 'none';
}

export const DEFAULT_PITCH = '35';
export const DEFAULT_ORIENTATION = '180';

/** Flat-roof racking tilt is used only when that assumption has a number. Otherwise the plane keeps 35. */
export function planePitchDefault(flatTilt: number | null, mount: string): string {
  if (mount.startsWith('flat') && flatTilt !== null && flatTilt >= 0 && flatTilt <= 70) {
    return String(flatTilt);
  }
  return DEFAULT_PITCH;
}

export function withPlaneDefaults(plane: PlaneDraft): PlaneDraft {
  return {
    ...plane,
    pitch: plane.pitch.trim() === '' ? DEFAULT_PITCH : plane.pitch,
    orientation: plane.orientation.trim() === '' ? DEFAULT_ORIENTATION : plane.orientation,
  };
}

export function emptyPlane(id: string): PlaneDraft {
  return {
    id,
    mode: 'type',
    typedArea: '',
    mount: '',
    pitch: DEFAULT_PITCH,
    orientation: DEFAULT_ORIENTATION,
    shading: 'not_assessed',
    vertices: [],
    outlineClosed: false,
    flatLayout: 'south',
    roofShading: 'none',
  };
}

/** The control a validation message should scroll to and focus. */
export function focusTargetForError(key: string): string {
  if (key === 'pin') return 'pin-confirm';
  if (key === 'siteType') return 'site-type';
  if (key === 'hours') return 'start';
  if (key === 'ppa') return 'ppa-question';
  return key;
}

export function initialState(): ToolState {
  return {
    step: 0,
    siteName: '',
    postcode: '',
    lat: null,
    lon: null,
    country: '',
    adminDistrict: '',
    siteType: '',
    pinConfirmed: false,
    locationSkipped: false,
    sampleNote: '',
    planes: [emptyPlane('plane-1')],
    annualKwh: '',
    annualSpend: '',
    importRate: '',
    exportRate: '',
    usePence: false,
    daysPerWeek: '',
    hourStart: '',
    hourEnd: '',
    weekendUsePercent: '',
    operatingProfile: 'weekday',
    sizing: 'roof',
    kMatch: '',
    lossPercent: '',
    userKwp: '',
    userCapex: '',
    ppaNeeded: '',
    batteryOn: false,
    batteryKwh: '',
    batteryAsked: false,
    batteryMode: 'pv',
    enquiry: emptyEnquiry(),
    enquiryTouched: false,
    lead: {
      name: '',
      organisation: '',
      role: '',
      email: '',
      phone: '',
      timescale: '',
      interests: ['design'],
      message: '',
      marketing: false,
      nzc: false,
      honeypot: '',
      renderedAt: 0,
      formToken: '',
      turnstileToken: '',
    },
    ref: '',
  };
}

const STORAGE_KEY = 'lss-pvf-draft-v1';

/** Fill empty rate boxes from the admin defaults. The figures are pence. */
export function withUsageDefaults(
  state: ToolState,
  usage: { daysPerWeek: number; hourStart: number; hourEnd: number; weekendPercent: number },
): ToolState {
  return {
    ...state,
    daysPerWeek: state.daysPerWeek.trim() === '' ? String(usage.daysPerWeek) : state.daysPerWeek,
    hourStart: state.hourStart.trim() === '' ? String(usage.hourStart) : state.hourStart,
    hourEnd: state.hourEnd.trim() === '' ? String(usage.hourEnd) : state.hourEnd,
    weekendUsePercent: state.weekendUsePercent.trim() === '' ? String(usage.weekendPercent) : state.weekendUsePercent,
  };
}

export interface DefaultedField {
  id: string;
  step: number;
  field: string;
}

/** Inputs still sitting on a starting value. The results name these and link back to the field. */
export function defaultedFields(
  state: ToolState,
  loadAssumed: boolean,
  defaults: { importRate: string; exportRate: string; pitch: string; orientation: string; days: string; start: string; end: string; weekend: string },
): DefaultedField[] {
  const plane = state.planes[0];
  const items: DefaultedField[] = [];
  if (!plane || plane.shading === 'not_assessed') items.push({ id: 'shade', step: 2, field: 'shading-0' });
  if (!plane || plane.pitch.trim() === '' || plane.pitch === defaults.pitch) items.push({ id: 'tilt', step: 2, field: 'pitch-0' });
  if (plane?.flatLayout !== 'eastWest' && (!plane || plane.orientation.trim() === '' || plane.orientation === defaults.orientation)) items.push({ id: 'direction', step: 2, field: 'orientation-0' });
  if (state.importRate.trim() === '' || state.importRate === defaults.importRate) items.push({ id: 'import', step: 3, field: 'import' });
  if (state.exportRate.trim() === '' || state.exportRate === defaults.exportRate) items.push({ id: 'export', step: 3, field: 'export' });
  if (loadAssumed || state.annualKwh.trim() === '') items.push({ id: 'use', step: 5, field: 'results-kwh' });
  if (!state.operatingProfile || state.operatingProfile === 'weekday') {
    items.push({ id: 'profile', step: 3, field: 'profile' });
  }
  if (plane?.mount.startsWith('flat')) {
    items.push({ id: 'flatLayout', step: 2, field: 'flat-layout-0' });
  }
  return items;
}

export function withRateDefaults(state: ToolState, importPence: number | null, exportPence: number | null): ToolState {
  const importEmpty = state.importRate.trim() === '';
  const exportEmpty = state.exportRate.trim() === '';
  if (!importEmpty && !exportEmpty) return state;
  return {
    ...state,
    importRate: importEmpty && importPence !== null ? String(importPence) : state.importRate,
    exportRate: exportEmpty && exportPence !== null ? String(exportPence) : state.exportRate,
    usePence: importEmpty || exportEmpty ? true : state.usePence,
  };
}

export function siteCanContinue(state: Pick<ToolState, 'postcode' | 'lat' | 'pinConfirmed' | 'locationSkipped' | 'siteType'>): boolean {
  if (!state.siteType) {
    return false;
  }
  if (state.locationSkipped) {
    return state.postcode.trim() !== '';
  }
  return state.postcode.trim() !== '' && state.lat !== null && state.pinConfirmed;
}

export function persistable(state: ToolState): ToolState {
  return {
    ...state,
    lead: {
      ...initialState().lead,
      interests: ['design'],
    },
    ref: '',
  };
}

export function loadDraft(): ToolState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as ToolState;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.planes)) {
      return null;
    }
    const planes = parsed.planes.map((plane) => withPlaneDefaults({ ...emptyPlane(plane.id || 'plane'), ...plane }));
    return {
      ...initialState(),
      ...parsed,
      planes,
      enquiry: { ...emptyEnquiry(), ...(parsed.enquiry ?? {}) },
      enquiryTouched: Boolean(parsed.enquiryTouched),
      lead: initialState().lead,
      ref: '',
    };
  } catch {
    return null;
  }
}

export function saveDraft(state: ToolState): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persistable(state)));
  } catch {
    /* session storage is optional */
  }
}
