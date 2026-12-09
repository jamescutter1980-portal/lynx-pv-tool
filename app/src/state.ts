export interface PlaneDraft {
  id: string;
  mode: 'type' | 'draw';
  typedArea: string;
  mount: string;
  pitch: string;
  orientation: string;
  shading: 'not_assessed' | 'little' | 'some' | 'significant';
  vertices: Array<[number, number]>;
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
  sizing: 'roof' | 'match';
  kMatch: string;
  lossPercent: string;
  userKwp: string;
  userCapex: string;
  ppaNeeded: '' | 'yes' | 'no';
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
    sizing: 'roof',
    kMatch: '',
    lossPercent: '',
    userKwp: '',
    userCapex: '',
    ppaNeeded: '',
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
    return { ...initialState(), ...parsed, planes, lead: initialState().lead, ref: '' };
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
