import { cloneElement, type ComponentChildren, type VNode } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { assumptionLines, blankProject, numberFrom, kwpForDemand, type AssumptionsFile, type AssumptionLine, type ProjectResult } from '../../core/src/index';
import { ApiError, apiFetch, readError, type PublicConfig } from './api';
import { batteryOffer, batterySettings, buildBatteryScenario, chosenCapacity, dayBalanceInput, type BatteryScenario, type BatterySettings } from './batteryView';
import { CashflowChart, CountUp, DayChart, MonthlyChart, Segment, SplitDonut, monthlyMoney, prefersReducedMotion, splitShare, type ChartRow } from './charts';
import { formatGbp, formatNumber, reportFileName, ukLongDate } from './format';
import { costLines, economicsFrom } from './money';
import { pvgisAttribution } from './pvgisCredit';
import { indicativeCostText, shownSplit, shownYear1 } from './resultFigures';
import { termsHref } from './terms';
import { list, text, type CopyTree } from './i18n';
import type { MapHandle } from './map/createMap';
import { annualLoad, buildAssessment, collapsePlaneYields, panelDensity, preparePlanes, rateInPounds, shadeBlocks, type YieldQuery } from './model';
import type { TileConfig } from './map/tiles';
import {
  buildEnquiryFigures,
  enquiryBody,
  JOURNEY_IDS,
  mergeJourney,
  rateSource,
  showUsageNudge,
  sourceSentence,
  visibleJourney,
  visibleSources,
  type EnquiryDraft,
  type SourceInput,
} from './enquiry';
import { emptyPlane, defaultedFields, focusTargetForError, initialState, loadDraft, planePitchDefault, roofShadingOf, saveDraft, siteCanContinue, withRateDefaults, withUsageDefaults, type PlaneDraft, type ToolState } from './state';

const MONTHS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

function defaultSentences(copy: CopyTree, state: ToolState, loadAssumed: boolean, economics: ReturnType<typeof economicsFrom>): string[] {
  const plane = state.planes[0];
  return defaultedFields(state, loadAssumed, {
    importRate: economics.importPence !== null ? String(economics.importPence) : '28',
    exportRate: economics.exportPence !== null ? String(economics.exportPence) : '9',
    pitch: '35',
    orientation: '180',
    days: String(economics.profileDays ?? 5),
    start: String(economics.profileStart ?? 8),
    end: String(economics.profileEnd ?? 18),
    weekend: String(economics.profileWeekend ?? 0),
  }).map((item) => {
    if (item.id === 'shade') return text(copy, 'results.defaultShade');
    if (item.id === 'tilt') return text(copy, 'results.defaultTilt', { value: `${plane?.pitch || '35'}°` });
    if (item.id === 'direction') {
      const degrees = plane?.orientation || '180';
      return text(copy, 'results.defaultDirection', { value: degrees === '180' ? 'south (180°)' : `${degrees}°` });
    }
    if (item.id === 'import') return text(copy, 'results.defaultImport', { value: penceLabel(state.importRate || String(economics.importPence ?? 28), state.usePence) });
    if (item.id === 'export') return text(copy, 'results.defaultExport', { value: penceLabel(state.exportRate || String(economics.exportPence ?? 9), state.usePence) });
    if (item.id === 'use') return text(copy, 'results.defaultUse');
    if (item.id === 'profile') return text(copy, 'results.defaultProfile', { name: text(copy, `profiles.${state.operatingProfile || 'weekday'}`) });
    if (item.id === 'flatLayout') return text(copy, 'results.defaultFlat', { name: plane?.flatLayout === 'eastWest' ? text(copy, 'plane.flatEastWest') : text(copy, 'plane.flatSouth') });
    return text(copy, 'results.defaultDays', {
      days: state.daysPerWeek || String(economics.profileDays ?? 5),
      start: state.hourStart || String(economics.profileStart ?? 8),
      end: state.hourEnd || String(economics.profileEnd ?? 18),
      weekend: state.weekendUsePercent || String(economics.profileWeekend ?? 0),
    });
  });
}

function penceLabel(value: string, usePence: boolean): string {
  return usePence ? `${value}p` : `£${value}`;
}

function assumptionRows(lines: string[]): Array<{ label: string; value: string }> {
  return lines.map((line) => {
    const split = line.indexOf(':');
    return split > 0 ? { label: line.slice(0, split), value: line.slice(split + 1).trim() } : { label: line, value: '' };
  });
}

function DefaultsUsed({
  copy,
  state,
  loadAssumed,
  importRate,
  exportRate,
  days,
  start,
  end,
  weekend,
  onEdit,
}: {
  copy: CopyTree;
  state: ToolState;
  loadAssumed: boolean;
  importRate: string;
  exportRate: string;
  days: string;
  start: string;
  end: string;
  weekend: string;
  onEdit: (step: number, field: string) => void;
}) {
  const items = defaultedFields(state, loadAssumed, {
    importRate,
    exportRate,
    pitch: '35',
    orientation: '180',
    days,
    start,
    end,
    weekend,
  });
  if (!items.length) return null;
  const sentences = defaultSentences(copy, state, loadAssumed, {
    example: false,
    kwpPerM2: null,
    importPence: Number(importRate),
    exportPence: Number(exportRate),
    selfPercent: null,
    inflationPercent: null,
    omPerKwp: null,
    degradationPercent: null,
    years: null,
    carbonKgPerKwh: null,
    carbonSource: '',
    carbonYear: '',
    bands: [],
    profileDays: Number(days),
    profileStart: Number(start),
    profileEnd: Number(end),
    profileWeekend: Number(weekend),
  });
  return (
    <section className="lss-pvf-defaults">
      <h3>{text(copy, 'results.defaultsTitle')}</h3>
      <table className="lss-pvf-assumptions">
        <tbody>
          {items.map((item, index) => {
            const row = assumptionRows([sentences[index] ?? ''])[0];
            return (
              <tr key={item.id}>
                <th scope="row">{row?.label}</th>
                <td>{row?.value}</td>
                <td><button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => onEdit(item.step, item.field)}>{text(copy, 'results.edit')}</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function SamplePlan({ title, note }: { title: string; note: string }) {
  return (
    <figure className="lss-pvf-plan">
      <svg viewBox="0 0 320 180" role="img" aria-label={title}>
        <rect x="36" y="28" width="248" height="124" fill="#F2F2F2" stroke="#3C3C3B" stroke-width="3" />
        <rect x="64" y="52" width="72" height="76" fill="#52D11E" />
        <rect x="148" y="52" width="72" height="76" fill="#52D11E" />
        <rect x="232" y="52" width="28" height="76" fill="#8D8D8E" />
      </svg>
      <figcaption>
        <strong>{title}</strong>
        <p>{note}</p>
      </figcaption>
    </figure>
  );
}

function BrandLogo({ config, tone }: { config: PublicConfig; tone: 'on-light' | 'on-dark' }) {
  const src = tone === 'on-dark' ? config.logos?.onDark : config.logos?.onLight;
  const alt = config.logos?.alt || text(config.copy, 'brand.logoAlt') || text(config.copy, 'brandName');
  if (!src) {
    return <p className="lss-pvf-wordmark">{text(config.copy, 'brandName')}</p>;
  }
  return <img className={`lss-pvf-logo lss-pvf-logo-${tone}`} src={src} alt={alt} />;
}

function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: ComponentChildren;
}) {
  const described = [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  const control = cloneElement(children as VNode<Record<string, unknown>>, {
    id,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': described || undefined,
  });
  return (
    <div className="lss-pvf-field">
      <label for={id}>{label}</label>
      {control}
      {help ? <p id={`${id}-help`} className="lss-pvf-help">{help}</p> : null}
      {error ? <p id={`${id}-error`} className="lss-pvf-error">{error}</p> : null}
    </div>
  );
}

function Source({ label, detail }: { label: string; detail: string }) {
  const [open, setOpen] = useState(false);
  const id = useMemo(() => `src-${label.replace(/\s+/g, '-').toLowerCase()}`, [label]);
  return (
    <span className="lss-pvf-source">
      <button type="button" className="lss-pvf-info" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="lss-pvf-info-mark">i</span>
        <span className="lss-pvf-sr">{label}</span>
      </button>
      {open ? <span className="lss-pvf-info-note" id={id} role="note">{detail}</span> : null}
    </span>
  );
}

export function App({ config, hero, title }: { config: PublicConfig; hero: boolean; title: string }) {
  const copy = config.copy;
  const assumptions = config.assumptions as AssumptionsFile;
  const [state, setState] = useState<ToolState>(() => loadDraft() ?? initialState());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [yieldRows, setYieldRows] = useState<Array<Record<string, unknown> | null>>([]);
  const [yieldStatus, setYieldStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [yieldError, setYieldError] = useState('');
  const [retry, setRetry] = useState(0);
  const [live, setLive] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [aerial, setAerial] = useState(false);
  const mapRef = useRef<MapHandle | null>(null);
  useEffect(() => {
    if (state.step !== 5 && state.step !== 6) return;
    const node = document.getElementById(state.step === 6 ? 'lss-pvf-enquiry' : 'lss-pvf-results-start');
    if (!node) return;
    node.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }, [state.step]);
  const mapNode = useRef<HTMLDivElement>(null);
  const heading = title || config.toolTitle || text(copy, 'toolName');
  const termsUrl = termsHref(config.termsOfUseUrl);

  useEffect(() => {
    saveDraft(state);
  }, [state]);

  useEffect(() => {
    if (state.step !== 6) {
      return;
    }
    let cancelled = false;
    apiFetch(config, 'formToken')
      .then(async (response) => {
        if (!response.ok || cancelled) {
          return;
        }
        const body = (await response.json()) as { token?: string };
        if (!body.token || cancelled) {
          return;
        }
        setState((current) => ({ ...current, lead: { ...current.lead, formToken: body.token ?? '' } }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [state.step, config]);

  const economics = economicsFrom(config);
  useEffect(() => {
    setState((current) => withUsageDefaults(withRateDefaults({
      ...current,
      lossPercent: current.lossPercent || String(numberFrom(assumptions, 'pvgis.lossPercent') ?? ''),
      kMatch: current.kMatch || String(numberFrom(assumptions, 'match.kDefault') ?? ''),
    }, economics.importPence, economics.exportPence), {
      daysPerWeek: economics.profileDays ?? 5,
      hourStart: economics.profileStart ?? 8,
      hourEnd: economics.profileEnd ?? 18,
      weekendPercent: economics.profileWeekend ?? 0,
    }));
  }, [assumptions, economics.importPence, economics.exportPence, economics.profileDays, economics.profileStart, economics.profileEnd, economics.profileWeekend]);
  const density = useMemo(() => panelDensity(economics.kwpPerM2, assumptions), [economics.kwpPerM2, assumptions]);
  const edgeSetbackM = economics.edgeSetbackM ?? numberFrom(assumptions, 'layout.edgeSetbackM');
  const prepared = useMemo(() => preparePlanes(state, assumptions, density.kwpPerM2, edgeSetbackM), [state, assumptions, density.kwpPerM2, edgeSetbackM]);
  const blocked = shadeBlocks(state, assumptions);
  const signature = JSON.stringify({
    lat: state.lat,
    lon: state.lon,
    planes: state.planes,
    loss: state.lossPercent,
    userKwp: state.userKwp,
    sizing: state.sizing,
    kMatch: state.kMatch,
    annualKwh: state.annualKwh,
    annualSpend: state.annualSpend,
    importRate: state.importRate,
    usePence: state.usePence,
    retry,
  });

  useEffect(() => {
    const queries = prepared.flatMap((plane) => plane.queries);
    if (blocked || prepared.some((plane) => plane.queries.length === 0)) {
      setYieldRows(prepared.map(() => null));
      setYieldStatus('idle');
      if (!blocked) {
        setYieldError('');
      }
      return;
    }
    const ready = queries as YieldQuery[];
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setYieldStatus('loading');
      postYield(config, copy, ready, state, prepared.every((plane) => plane.referenceOnly))
        .then((rows) => {
          if (cancelled) return;
          setYieldRows(collapsePlaneYields(prepared, rows));
          setYieldStatus('ok');
          setYieldError('');
          setLive(text(copy, 'live.updated'));
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setYieldRows(prepared.map(() => null));
          setYieldStatus('error');
          setYieldError(error instanceof Error ? error.message : text(copy, 'errors.pvgis'));
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [signature, blocked]);

  useEffect(() => {
    if (state.step !== 1 || state.lat === null || state.lon === null || !mapNode.current) {
      return;
    }
    let gone = false;
    const node = mapNode.current;
    const lat = state.lat;
    const lon = state.lon;
    const vertices = state.planes[0]?.vertices ?? [];
    const closed = state.planes[0]?.outlineClosed === true;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setState((current) => {
        const plane = current.planes[0];
        if (!plane || plane.outlineClosed) return current;
        const planes = current.planes.map((item, index) => index === 0 ? { ...item, vertices: [], outlineClosed: false } : item);
        return { ...current, planes };
      });
    };
    window.addEventListener('keydown', onKey);
    import('./map/createMap').then(({ mountMap }) => {
      if (gone) return;
      return mountMap(node, {
        lat,
        lon,
        styleUrl: config.tiles?.basemap?.available ? '' : (config.mapStyleUrl || ''),
        tiles: config.tiles,
        vertices,
        closed,
        onAdd: (clickLon, clickLat) => {
          setState((current) => {
            const planes = current.planes.map((plane, index) => {
              if (index !== 0 || plane.outlineClosed) return plane;
              return { ...plane, mode: 'draw' as const, outlineClosed: false, vertices: [...plane.vertices, [clickLon, clickLat] as [number, number]] };
            });
            return { ...current, planes };
          });
        },
        onClose: () => {
          setState((current) => ({
            ...current,
            planes: current.planes.map((plane, index) => index === 0 && plane.vertices.length >= 3 ? { ...plane, mode: 'draw' as const, outlineClosed: true } : plane),
          }));
        },
        onTilesForbidden: () => {
          void refreshTiles(config, (tiles) => mapRef.current?.setTiles(tiles));
        },
      }).then((handle) => {
        if (!handle) {
          setMapFailed(true);
          return;
        }
        if (gone) {
          handle.remove();
          return;
        }
        setMapFailed(false);
        mapRef.current = handle;
      }).catch(() => {
        if (!gone) setMapFailed(true);
      });
    });
    return () => {
      gone = true;
      window.removeEventListener('keydown', onKey);
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [state.step, state.postcode, config.mapStyleUrl, config.tiles?.expiresAt]);

  useEffect(() => {
    mapRef.current?.setVertices(state.planes[0]?.vertices ?? [], state.planes[0]?.outlineClosed === true);
  }, [state.planes]);

  useEffect(() => {
    if (state.lat !== null && state.lon !== null) {
      mapRef.current?.setPin(state.lat, state.lon);
    }
  }, [state.lat, state.lon]);

  const view = useMemo(
    () => buildAssessment(state, assumptions, yieldRows, config.flags, density.kwpPerM2, {
      daysPerWeek: economics.profileDays ?? undefined,
      hourStart: economics.profileStart ?? undefined,
      hourEnd: economics.profileEnd ?? undefined,
      weekendPercent: economics.profileWeekend ?? undefined,
      nearShadeNone: economics.nearShadeNoneFactor ?? undefined,
      exportShare: economics.exportShare,
      edgeSetbackM,
    }),
    [state, assumptions, yieldRows, config.flags, density.kwpPerM2, economics.profileDays, economics.profileStart, economics.profileEnd, economics.profileWeekend, economics.nearShadeNoneFactor, economics.exportShare, edgeSetbackM],
  );
  const [money, setMoney] = useState<ProjectResult>(() => blankProject());
  const quoteKey = JSON.stringify({
    annual: view.annualKwh,
    kwp: view.kwp,
    self: view.balance?.selfConsumedKwh ?? null,
    exported: view.balance?.exportedKwh ?? null,
    importRate: state.importRate,
    exportRate: state.exportRate,
    usePence: state.usePence,
    userCapex: state.userCapex,
    mounts: prepared.map((plane) => `${plane.draft.mount}:${plane.kwp ?? ''}`).join('|'),
  });
  useEffect(() => {
    if (view.annualKwh === null && view.kwp === null) {
      setMoney(blankProject());
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      apiFetch(config, 'quote', {
        method: 'POST',
        body: JSON.stringify({
          annualKwh: view.annualKwh,
          kwp: view.kwp,
          profileSelfKwh: view.balance?.selfConsumedKwh ?? null,
          profileExportKwh: view.balance?.exportedKwh ?? null,
          importRate: state.importRate,
          exportRate: state.exportRate,
          usePence: state.usePence,
          userCapex: state.userCapex,
          roofPlanes: prepared.map((plane) => ({ kwp: plane.kwp, mount: plane.draft.mount })),
        }),
      })
        .then(async (response) => {
          if (!response.ok || cancelled) {
            return;
          }
          const body = (await response.json()) as ProjectResult;
          if (!cancelled && body && typeof body === 'object') {
            setMoney({ ...blankProject(), ...body });
          }
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [quoteKey, config]);
  const lines = costLines(copy, economics, money, state);
  const figuresShort = economics.figuresNoteShort?.trim() || text(copy, 'costs.figuresShort');
  const figuresFull = economics.figuresNote?.trim() || text(copy, 'costs.figuresFull');
  const battery = useMemo(() => {
    if (economics.batteryEnabled !== true || !view.balance || state.lat === null) return null;
    const settings = batterySettings(economics);
    const offer = batteryOffer(view.balance.exportedKwh, view.balance.generationKwh, settings);
    const visitorImport = rateInPounds(state.importRate, state.usePence);
    const visitorExport = state.exportRate.trim() === '' ? null : rateInPounds(state.exportRate, state.usePence);
    const importGbp = visitorImport ?? (economics.importPence === null ? null : economics.importPence / 100);
    const exportGbp = visitorExport ?? (economics.exportPence === null ? null : economics.exportPence / 100);
    if (importGbp === null || exportGbp === null) return { offer, settings, scenario: null };
    const read = (value: string, fallback: number) => {
      if (value.trim() === '') return fallback;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    };
    const scenario = buildBatteryScenario({
      days: dayBalanceInput(view.balance, state.lat, {
        daysPerWeek: read(state.daysPerWeek, economics.profileDays ?? 5),
        hourStart: read(state.hourStart, economics.profileStart ?? 8),
        hourEnd: read(state.hourEnd, economics.profileEnd ?? 18),
        weekendUsePercent: read(state.weekendUsePercent, economics.profileWeekend ?? 0),
      }, assumptions),
      summer: view.balance.summerDay,
      winter: view.balance.winterDay,
      capacityKwh: chosenCapacity(state.batteryKwh, offer.suggestedKwh, settings.capKwh),
      settings,
      importGbp,
      exportGbp,
      money,
      kwp: view.kwp,
      economics,
    });
    return { offer, settings, scenario };
  }, [view, state.lat, state.importRate, state.exportRate, state.usePence, state.daysPerWeek, state.hourStart, state.hourEnd, state.weekendUsePercent, state.batteryKwh, economics, money, assumptions, economics.batteryEnabled]);
  const load = annualLoad(state);
  const usageNudge = showUsageNudge(state.annualKwh, view.loadAssumed);
  const batteryShown = Boolean(battery && (battery.offer.triggered || state.batteryAsked || state.batteryOn));
  const checked = economics.checkedDates ?? { cost: '', rates: '', carbon: '', pvgis: '', battery: '' };
  const sourceItems: SourceInput[] = [
    { id: 'cost', label: text(copy, 'sources.cost'), source: text(copy, 'sources.costSource'), checked: checked.cost ?? '' },
    {
      id: 'rates',
      label: text(copy, 'sources.rates'),
      source: rateSource(
        state.importRate,
        state.exportRate,
        economics.importPence !== null ? String(economics.importPence) : '28',
        economics.exportPence !== null ? String(economics.exportPence) : '9',
        text(copy, 'sources.ratesEntered'),
        text(copy, 'sources.ratesDefault'),
      ),
      checked: checked.rates ?? '',
    },
    { id: 'carbon', label: text(copy, 'sources.carbon'), source: economics.carbonSource || '', checked: checked.carbon ?? '' },
    { id: 'pvgis', label: text(copy, 'sources.pvgis'), source: pvgisAttribution(text(copy, 'footer.pvgis'), view.radiationDb || 'PVGIS', view.yearMin && view.yearMax ? `${view.yearMin}–${view.yearMax}` : ''), checked: checked.pvgis ?? '' },
  ];
  if (batteryShown) {
    sourceItems.push({ id: 'battery', label: text(copy, 'sources.battery'), source: text(copy, 'sources.batterySource'), checked: checked.battery ?? '' });
  }
  const sources = visibleSources(sourceItems);
  const journey = visibleJourney(mergeJourney(
    Object.fromEntries(JOURNEY_IDS.map((id) => [id, { title: text(copy, `journey.steps.${id}.title`), sentence: text(copy, `journey.steps.${id}.sentence`) }])),
    economics.journey,
  ));
  const batteryView = state.batteryOn && state.batteryMode === 'battery' && battery?.scenario ? battery.scenario : null;
  const split = shownSplit({
    balanceSelf: view.balance?.selfConsumedKwh ?? null,
    balanceExport: view.balance?.exportedKwh ?? null,
    quoteSelf: money.selfKwh,
    quoteExport: money.exportKwh,
    batteryOn: batteryView !== null,
    batterySelf: batteryView?.year.onSiteKwh ?? null,
    batteryExport: batteryView?.year.exportKwh ?? null,
  });
  const year1Text = shownYear1(lines.year1, batteryView !== null, batteryView ? formatGbp(batteryView.withBattery) : null);
  const costLine = indicativeCostText(text(copy, 'costs.indicative'), lines.capex);
  const splitLine = split.selfKwh !== null && split.exportKwh !== null
    ? text(copy, 'results.selfLine', { self: formatNumber(split.selfKwh), exported: formatNumber(split.exportKwh) })
    : null;

  function currentEnquiry(): EnquiryDraft {
    const plane = state.planes[0];
    const withBatteryCost = state.batteryOn && battery?.scenario && battery.scenario.capexLow !== null && battery.scenario.capexHigh !== null
      ? moneyRange(battery.scenario.capexLow, battery.scenario.capexHigh)
      : '';
    return buildEnquiryFigures({
      postcode: state.postcode,
      area: state.adminDistrict,
      roofType: plane?.mount ? text(copy, `mounts.${plane.mount}`) : '',
      kwp: view.kwp,
      annualGenerationKwh: view.annualKwh,
      annualUseKwh: load.kwh ?? view.annualKwh,
      year1Saving: state.batteryOn && state.batteryMode === 'battery' && battery?.scenario ? formatGbp(battery.scenario.withBattery) : (lines.year1 ?? ''),
      costRange: withBatteryCost !== '' && withBatteryCost !== '—' ? withBatteryCost : (lines.capex ?? ''),
      batteryShown,
      batteryOn: state.batteryOn,
      batteryKwh: batteryShown && state.batteryOn && battery?.scenario ? battery.scenario.capacityKwh : null,
      batteryOffLabel: text(copy, 'enquiry.batteryOff'),
      profile: text(copy, `profiles.${state.operatingProfile || 'weekday'}`),
      shading: state.planes.map((plane) => text(copy, roofShadingOf(plane.roofShading) === 'partial' ? 'plane.shadePartial' : roofShadingOf(plane.roofShading) === 'full' ? 'plane.shadeFull' : 'plane.shadeNone')).join(', '),
    });
  }

  useEffect(() => {
    if (state.step !== 6 || state.enquiryTouched) return;
    const next = currentEnquiry();
    setState((current) => {
      if (current.step !== 6 || current.enquiryTouched) return current;
      if (JSON.stringify(current.enquiry) === JSON.stringify(next)) return current;
      return { ...current, enquiry: next };
    });
  });

  function patch(partial: Partial<ToolState>) {
    setState((current) => ({ ...current, ...partial }));
  }

  function patchPlane(index: number, partial: Partial<PlaneDraft>) {
    setState((current) => ({
      ...current,
      planes: current.planes.map((plane, planeIndex) => (planeIndex === index ? { ...plane, ...partial } : plane)),
    }));
  }

  function validate(step: number): Record<string, string> {
    const next: Record<string, string> = {};
    if (step === 1 && !siteCanContinue(state)) {
      if (!state.postcode.trim() || (!state.locationSkipped && state.lat === null)) next.postcode = lookupFailed ? text(copy, 'errors.postcodeMissing') : text(copy, 'errors.postcode');
      if (!state.locationSkipped && state.lat !== null && !state.pinConfirmed) next.pin = text(copy, 'errors.pin');
      if (!state.siteType) next.siteType = text(copy, 'errors.siteType');
    }
    if (step === 2) {
      state.planes.forEach((plane, index) => {
        const area = plane.mode === 'type' ? Number(plane.typedArea) : prepared[index]?.area;
        const min = numberFrom(assumptions, 'geometry.areaMinM2') ?? 0;
        const max = numberFrom(assumptions, 'geometry.areaMaxM2') ?? Number.POSITIVE_INFINITY;
        if (area === null || !Number.isFinite(area) || area < min || area > max) next[`area-${index}`] = text(copy, 'errors.area');
        if (!plane.mount) next[`mount-${index}`] = text(copy, 'errors.mount');
        const pitch = Number(plane.pitch);
        const pitchMax = numberFrom(assumptions, 'geometry.pitchMaxDeg') ?? 70;
        if (plane.pitch.trim() === '' || pitch < 0 || pitch > pitchMax) next[`pitch-${index}`] = text(copy, 'errors.pitch');
        const eastWest = plane.mount.startsWith('flat') && plane.flatLayout === 'eastWest';
        const orientation = Number(plane.orientation);
        if (!eastWest && (plane.orientation.trim() === '' || orientation < 0 || orientation > 359)) next[`orientation-${index}`] = text(copy, 'errors.orientation');
      });
    }
    if (step === 3) {
      const rate = rateInPounds(state.importRate, state.usePence);
      const maxRate = numberFrom(assumptions, 'energy.importRateMax') ?? 2;
      if (rate === null || rate <= 0 || rate > maxRate) next.import = text(copy, 'errors.import');
      if (!state.operatingProfile) next.profile = text(copy, 'errors.profile');
    }
    if (step === 4 && !state.ppaNeeded) next.ppa = text(copy, 'errors.ppa');
    return next;
  }

  function revealErrors(found: Record<string, string>) {
    const first = Object.keys(found)[0];
    window.setTimeout(() => {
      const field = first ? document.getElementById(focusTargetForError(first)) : null;
      const summary = document.getElementById('lss-pvf-errors');
      const target = field ?? summary;
      target?.scrollIntoView({ block: 'center' });
      if (field instanceof HTMLElement) {
        field.focus();
        return;
      }
      if (summary instanceof HTMLElement) summary.focus();
    }, 0);
  }

  function go(nextStep: number) {
    if (nextStep > state.step) {
      const found = validate(state.step);
      setErrors(found);
      if (Object.keys(found).length) {
        revealErrors(found);
        return;
      }
    }
    setErrors({});
    setNotice('');
    if (nextStep === 6 && !state.enquiryTouched) {
      patch({ step: 6, enquiry: currentEnquiry() });
      return;
    }
    patch({ step: nextStep });
  }

  async function findPostcode() {
    setNotice('');
    setLookupFailed(false);
    const response = await apiFetch(config, 'geocode', {}, true, { postcode: state.postcode.trim() });
    if (!response.ok) {
      setLookupFailed(true);
      setErrors({ postcode: await readError(response, text(copy, 'errors.postcodeMissing')) });
      return;
    }
    const body = (await response.json()) as { lat: number; lon: number; country: string; adminDistrict: string; postcode: string; sample?: boolean; note?: string };
    patch({
      lat: body.lat,
      lon: body.lon,
      country: body.country,
      adminDistrict: body.adminDistrict,
      postcode: body.postcode || state.postcode,
      pinConfirmed: false,
      locationSkipped: false,
      sampleNote: body.sample ? (body.note || text(copy, 'demo.locationNote')) : '',
    });
    setErrors({});
  }

  function continueWithoutMap() {
    patch({ locationSkipped: true, pinConfirmed: true });
    setLookupFailed(false);
    setErrors({});
  }

  async function submitLead() {
    const found: Record<string, string> = {};
    if (!state.lead.name.trim()) found.name = text(copy, 'errors.name');
    if (!state.lead.organisation.trim()) found.organisation = text(copy, 'errors.organisation');
    if (!state.lead.role) found.role = text(copy, 'errors.role');
    if (!state.lead.email.includes('@')) found.email = text(copy, 'errors.email');
    if (!state.lead.interests.length) found.interests = text(copy, 'errors.interests');
    if (config.turnstileSiteKey && !state.lead.turnstileToken) found.turnstile = text(copy, 'errors.turnstile');
    setErrors(found);
    if (Object.keys(found).length) {
      revealErrors(found);
      return;
    }
    setSubmitting(true);
    const response = await apiFetch(config, 'lead', {
      method: 'POST',
      body: JSON.stringify({
        honeypot: state.lead.honeypot,
        formToken: state.lead.formToken,
        turnstileToken: state.lead.turnstileToken,
        contact: {
          name: state.lead.name,
          organisation: state.lead.organisation,
          role: state.lead.role,
          email: state.lead.email,
          phone: state.lead.phone,
        },
        interests: state.lead.interests,
        timescale: state.lead.timescale,
        message: state.lead.message,
        marketingOptIn: state.lead.marketing,
        nzcReferralOptIn: state.ppaNeeded === 'yes' && state.lead.nzc,
        ppaOrBillingNeeded: state.ppaNeeded === 'yes',
        wording: config.wordingHashes,
        site: {
          name: state.siteName,
          postcode: state.postcode,
          lat: state.lat,
          lon: state.lon,
          country: state.country,
          siteType: state.siteType,
        },
        design: {
          kwpTotal: view.kwp,
          loss: state.lossPercent,
          roofShading: state.planes.map((plane) => roofShadingOf(plane.roofShading)),
          planes: prepared.map((plane) => ({ area: plane.area, kwp: plane.kwp, modules: plane.moduleCount, mount: plane.draft.mount, roofShading: roofShadingOf(plane.draft.roofShading) })),
        },
        energy: { annualKwh: load.kwh, source: load.source, importRate: rateInPounds(state.importRate, state.usePence), exportRate: state.exportRate },
        results: { eYear: view.annualKwh, specificYield: view.specificYield, saving1: view.year1Benefit, payback: view.paybackYears },
        enquiry: enquiryBody(state.enquiryTouched ? state.enquiry : currentEnquiry()),
        assumptionsVersion: assumptions.version,
      }),
    });
    setSubmitting(false);
    if (!response.ok) {
      setNotice(await readError(response, text(copy, 'errors.lead')));
      return;
    }
    const body = (await response.json()) as { ref: string };
    patch({ ref: body.ref });
    setNotice(text(copy, 'report.success'));
  }

  async function downloadPdf() {
    if (config.flags.pdfRequiresLead && !state.ref) {
      setNotice(text(copy, 'report.locked'));
      return;
    }
    const { buildPdf } = await import('./pdf/buildPdf');
    const [regular, semibold, bold, logoOnDark, logoOnLight] = await Promise.all([
      fetch(config.fonts.regular).then((response) => response.arrayBuffer()),
      fetch(config.fonts.semibold).then((response) => response.arrayBuffer()),
      fetch(config.fonts.bold).then((response) => response.arrayBuffer()),
      config.logos?.onDark ? fetch(config.logos.onDark).then((response) => response.arrayBuffer()) : Promise.resolve(undefined),
      config.logos?.onLight ? fetch(config.logos.onLight).then((response) => response.arrayBuffer()) : Promise.resolve(undefined),
    ]);
    const contactLines = [
      ...(config.contact.email ? [config.contact.email] : []),
      ...(config.contact.phone ? [config.contact.phone] : []),
    ];
    const plane = state.planes[0];
    const bytes = await buildPdf({
      title: text(copy, 'costs.pdfTitle'),
      preparedLabel: text(copy, 'costs.preparedFor'),
      preparedFor: state.siteName || text(copy, 'tbc.consultation'),
      siteLine: [state.siteName, state.postcode, state.country].filter(Boolean).join(', ') || state.postcode || text(copy, 'tbc.consultation'),
      dateLine: ukLongDate(),
      indicative: text(copy, 'costs.indicative'),
      example: Boolean(lines.capex),
      exampleBadge: text(copy, 'costs.exampleBadge'),
      figuresNote: figuresFull,
      demoBanner: config.demoMode ? text(copy, 'demo.banner') : '',
      glanceTitle: text(copy, 'costs.glance'),
      glance: [
        { label: text(copy, 'site.postcode'), value: state.postcode || text(copy, 'tbc.consultation') },
        { label: text(copy, 'plane.orientation'), value: plane?.orientation ? `${plane.orientation}°` : text(copy, 'tbc.consultation') },
        { label: text(copy, 'plane.pitch'), value: plane?.pitch ? `${plane.pitch}°` : text(copy, 'tbc.consultation') },
        { label: text(copy, 'plane.mount'), value: plane?.mount ? text(copy, `mounts.${plane.mount}`) : text(copy, 'tbc.consultation') },
        { label: text(copy, 'results.size'), value: view.kwp === null ? text(copy, 'tbc.consultation') : `${formatNumber(view.kwp, 1)} kWp` },
        { label: text(copy, 'profiles.label'), value: text(copy, `profiles.${state.operatingProfile || 'weekday'}`) },
        { label: 'Module', value: text(copy, 'results.assumptionLines.module', { text: String(assumptions.assumptions['module.name']?.value ?? ''), value: String(numberFrom(assumptions, 'module.wattPeak') ?? '') }).replace(/^Module:\s*/, '') },
      ],
      kpis: [
        { label: text(copy, 'results.size'), value: view.kwp === null ? null : `${formatNumber(view.kwp, 1)} kWp`, hint: text(copy, 'tbc.consultation'), icon: 'sun' },
        { label: text(copy, 'results.generation'), value: view.annualKwh === null ? null : `${formatNumber(view.annualKwh)} kWh`, hint: text(copy, 'results.generationUnknown'), icon: 'bolt' },
        { label: text(copy, 'costs.year1'), value: lines.year1, hint: text(copy, 'costs.empty'), icon: 'pound' },
        { label: text(copy, 'costs.payback'), value: lines.payback, hint: text(copy, 'costs.empty'), icon: 'leaf' },
      ],
      energyTitle: text(copy, 'costs.energyTitle'),
      monthlyTitle: text(copy, 'costs.chartMonthly'),
      monthly: view.monthlyKwh,
      months: list(copy, 'costs.months'),
      monthlyMissing: text(copy, 'results.generationUnknown'),
      specificLabel: text(copy, 'costs.specific'),
      specificValue: view.specificYield === null ? text(copy, 'tbc.consultation') : `${formatNumber(view.specificYield)} ${text(copy, 'results.yieldUnit')}`,
      generationLabel: text(copy, 'results.generation'),
      generationValue: view.annualKwh === null ? text(copy, 'results.generationUnknown') : `${formatNumber(view.annualKwh)} kWh`,
      assumptions: [
        ...assumptionSentences(assumptions, copy),
        ...(usageNudge ? [text(copy, 'results.useNudge')] : []),
        ...sources.map((item) => sourceSentence(item, (date) => text(copy, 'sources.checked', { date }))),
      ],
      costsTitle: text(copy, 'costs.title'),
      costsEmpty: text(copy, 'costs.notYet'),
      costs: [
        ...(lines.capex ? [{ label: text(copy, 'costs.capex'), value: lines.capex, icon: 'pound' as const }] : []),
        ...(lines.year1 ? [{ label: text(copy, 'costs.year1'), value: lines.year1, icon: 'bolt' as const }] : []),
        ...(lines.payback ? [{ label: text(copy, 'costs.payback'), value: lines.payback, icon: 'sun' as const }] : []),
        ...(lines.cumulative && lines.cumulativeBasis === 'net' ? [{ label: lines.cumulativeLabel, value: lines.cumulative, icon: 'leaf' as const }] : []),
      ],
      costNotes: [lines.gridLine, lines.exclusions, ...defaultSentences(copy, state, view.loadAssumed, economics)].filter((line): line is string => Boolean(line)),
      cashflow: lines.capex || lines.cumulative ? money.cashflow : null,
      breakevenYear: money.breakevenYear,
      breakevenMark: money.breakevenYear === null ? '' : text(copy, 'costs.breakevenMark', { year: money.breakevenYear }),
      cashTitle: text(copy, 'costs.chartCash'),
      cashHelp: text(copy, 'costs.chartCashHelp'),
      tariff: lines.tariff,
      environmentTitle: text(copy, 'costs.environmentTitle'),
      carbonLines: [
        ...(lines.carbonAnnual ? [{ label: text(copy, 'costs.carbonAnnual'), value: lines.carbonAnnual }] : []),
        ...(lines.carbonLife ? [{ label: text(copy, 'costs.carbonLife'), value: lines.carbonLife }] : []),
      ],
      carbonSource: economics.carbonSource || economics.carbonYear,
      carbonHidden: text(copy, 'costs.carbonHidden'),
      nextTitle: text(copy, 'costs.nextTitle'),
      nextSteps: list(copy, 'costs.nextSteps'),
      contactTitle: text(copy, 'costs.contactTitle'),
      contactLines: contactLines.length ? contactLines : [text(copy, 'costs.contactEmpty')],
      disclaimer: text(copy, 'disclaimer.full'),
      followUp: text(copy, 'report.success'),
      footer: `${figuresFull} ${pvgisAttribution(text(copy, 'footer.pvgis'), view.radiationDb || 'PVGIS', view.yearMin && view.yearMax ? `${view.yearMin}–${view.yearMax}` : '')}`,
      batteryLines: state.batteryOn && battery?.scenario ? [
        `${text(copy, 'costs.batterySize')}: ${formatNumber(battery.scenario.capacityKwh, 0)} kWh`,
        `${text(copy, 'costs.batteryExtra')}: ${formatNumber(battery.scenario.year.dischargeKwh, 0)} kWh`,
        `${text(copy, 'costs.batteryOnSite')}: ${formatNumber((battery.scenario.year.onSiteKwh / battery.scenario.year.generationKwh) * 100, 0)}%`,
        `${text(copy, 'costs.batteryExport')}: ${formatNumber((battery.scenario.year.exportKwh / battery.scenario.year.generationKwh) * 100, 0)}%`,
        `${text(copy, 'costs.batteryExtraSaving')}: ${formatGbp(battery.scenario.extra)}`,
        `${text(copy, 'costs.batteryCost')}: ${formatGbp(battery.scenario.batteryCost)}`,
        `${text(copy, 'costs.batterySystem')}: ${battery.scenario.capexLow === null || battery.scenario.capexHigh === null ? '' : `${formatGbp(battery.scenario.capexLow)} to ${formatGbp(battery.scenario.capexHigh)}`}`,
        `${text(copy, 'costs.batteryPayback')}: ${battery.scenario.paybackLow === null || battery.scenario.paybackHigh === null ? '' : `${formatNumber(battery.scenario.paybackLow, 1)} to ${formatNumber(battery.scenario.paybackHigh, 1)} years`}`,
        text(copy, 'costs.batteryAssumption', { size: formatNumber(battery.scenario.capacityKwh, 0), efficiency: formatNumber((battery.settings.efficiency) * 100, 0), rate: formatNumber(battery.settings.gbpPerKwh, 0) }),
      ].filter((line) => !line.endsWith(': ')) : [],
      fonts: { regular, semibold, bold },
      logoOnDark,
      logoOnLight,
    });
    const blob = new Blob([Uint8Array.from(bytes)], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = reportFileName(state.postcode);
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const siteTypes = Object.entries({
    warehouse: text(copy, 'siteTypes.warehouse'),
    industrial: text(copy, 'siteTypes.industrial'),
    office: text(copy, 'siteTypes.office'),
    retail: text(copy, 'siteTypes.retail'),
    education: text(copy, 'siteTypes.education'),
    healthcare: text(copy, 'siteTypes.healthcare'),
    leisure: text(copy, 'siteTypes.leisure'),
    ...(config.flags.includeAgricultural ? { agricultural: text(copy, 'siteTypes.agricultural') } : {}),
    other: text(copy, 'siteTypes.other'),
  });

  return (
    <div lang="en-GB">
      <p className="lss-pvf-live" aria-live="polite">{live}</p>
      {config.demoMode ? <p className="lss-pvf-demo" role="status">{text(copy, 'demo.banner')}</p> : null}
      <header className="lss-pvf-hero">
        <BrandLogo config={config} tone="on-dark" />
        <h1>{heading}</h1>
        {hero ? <p>{text(copy, 'hero.intro')}</p> : null}
      </header>
      <nav aria-label={text(copy, 'stepper.label')}>
        <ol className="lss-pvf-stepper">
          {[0, 1, 2, 3, 4, 5, 6].map((step) => (
            <li key={step}>
              <button type="button" aria-current={state.step === step ? 'step' : undefined} onClick={() => go(step)}>
                {text(copy, `stepper.names.${step}`)}
                {step < state.step ? <span className="lss-pvf-sr"> {text(copy, 'stepper.completed')}</span> : null}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <p>{state.step === 0 ? text(copy, 'stepper.introduction') : text(copy, 'stepper.stepOf', { step: state.step })}</p>
      <div className="lss-pvf-layout">
        <div className="lss-pvf-card">
          {Object.keys(errors).length ? (
            <div id="lss-pvf-errors" className="lss-pvf-error-summary" role="alert" tabIndex={-1}>
              <p>{text(copy, 'errors.summary')}</p>
              <ul>
                {Object.entries(errors).map(([key, message]) => {
                  const target = focusTargetForError(key);
                  return (
                    <li key={key}>
                      <a href={`#${target}`} onClick={(event) => {
                        event.preventDefault();
                        const node = document.getElementById(target);
                        node?.scrollIntoView({ block: 'center' });
                        if (node instanceof HTMLElement) node.focus();
                      }}>{message}</a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
          {state.step === 0 ? (
            <section>
              <p>{text(copy, 'intro.commercial')}</p>
              <p>{text(copy, 'intro.purpose')}</p>
              <p>{text(copy, 'disclaimer.short')}</p>
              <p>{text(copy, 'intro.units')}</p>
              <h2>{text(copy, 'intro.needTitle')}</h2>
              <ul>
                <li>{text(copy, 'intro.needPostcode')}</li>
                <li>{text(copy, 'intro.needEnergy')}</li>
                <li>{text(copy, 'intro.needTariff')}</li>
              </ul>
            </section>
          ) : null}
          {state.step === 1 ? (
            <section>
              <Field id="postcode" label={text(copy, 'site.postcode')} help={text(copy, 'site.postcodeHelp')} error={errors.postcode}>
                <input id="postcode" autocomplete="postal-code" aria-invalid={errors.postcode ? 'true' : 'false'} aria-describedby="postcode-help" value={state.postcode} onInput={(event) => patch({ postcode: event.currentTarget.value })} />
              </Field>
              <Field id="building" label={text(copy, 'site.building')} help={text(copy, 'site.buildingHelp')}>
                <input id="building" maxLength={100} value={state.siteName} onInput={(event) => patch({ siteName: event.currentTarget.value })} />
              </Field>
              <button className="lss-pvf-btn lss-pvf-btn-secondary" type="button" onClick={findPostcode}>{lookupFailed ? text(copy, 'actions.retry') : text(copy, 'site.find')}</button>
              {lookupFailed ? (
                <p>
                  <button className="lss-pvf-btn lss-pvf-btn-secondary" type="button" onClick={continueWithoutMap}>{text(copy, 'demo.continue')}</button>
                </p>
              ) : null}
              {state.sampleNote ? <p>{state.sampleNote}</p> : null}
              {state.country ? (
                <p>{text(copy, 'site.country')}: {state.country}. {text(copy, 'site.district')}: {state.adminDistrict}.</p>
              ) : null}
              {mapFailed ? <p>{text(copy, 'demo.mapFailed')}</p> : null}
              {state.lat !== null ? (
                <>
                  {config.tiles?.basemap?.available ? (
                    config.tiles.imagery?.available ? null : <p>{text(copy, 'site.imageryUnavailable')}</p>
                  ) : <p>{text(copy, 'site.mapNote')}</p>}
                  {config.tiles?.imagery?.available ? (
                    <button
                      type="button"
                      className="lss-pvf-btn lss-pvf-btn-secondary"
                      onClick={() => {
                        const next = !aerial;
                        setAerial(next);
                        mapRef.current?.showImagery(next);
                      }}
                    >{aerial ? text(copy, 'site.street') : text(copy, 'site.aerial')}</button>
                  ) : null}
                  {aerial ? <p><a href="https://www.esri.com/">{text(copy, 'site.poweredByEsri')}</a></p> : null}
                  <div className="lss-pvf-map" ref={mapNode} role="application" aria-label={text(copy, 'site.mapTitle')} />
                  <div className="lss-pvf-inline" aria-label={text(copy, 'site.mapPan')}>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => mapRef.current?.pan(0, -80)}>{text(copy, 'site.north')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => mapRef.current?.pan(0, 80)}>{text(copy, 'site.south')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => mapRef.current?.pan(-80, 0)}>{text(copy, 'site.west')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => mapRef.current?.pan(80, 0)}>{text(copy, 'site.east')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => mapRef.current?.zoom(1)}>{text(copy, 'site.zoomIn')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => mapRef.current?.zoom(-1)}>{text(copy, 'site.zoomOut')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => {
                      const centre = mapRef.current?.center();
                      if (!centre) return;
                      setState((current) => ({
                        ...current,
                        planes: current.planes.map((plane, index) => index === 0 && !plane.outlineClosed ? { ...plane, mode: 'draw', vertices: [...plane.vertices, [centre.lon, centre.lat] as [number, number]] } : plane),
                      }));
                    }}>{text(copy, 'site.addPoint')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => setState((current) => ({
                      ...current,
                      planes: current.planes.map((plane, index) => index === 0 ? { ...plane, outlineClosed: false, vertices: plane.vertices.slice(0, -1) } : plane),
                    }))}>{text(copy, 'site.undo')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => setState((current) => ({
                      ...current,
                      planes: current.planes.map((plane, index) => index === 0 && plane.vertices.length >= 3 ? { ...plane, mode: 'draw', outlineClosed: true } : plane),
                    }))}>{text(copy, 'site.finish')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => setState((current) => ({
                      ...current,
                      planes: current.planes.map((plane, index) => index === 0 ? { ...plane, outlineClosed: false, vertices: [] } : plane),
                    }))}>{text(copy, 'site.clear')}</button>
                  </div>
                  <fieldset>
                    <legend>{text(copy, 'site.nudgeLegend')}</legend>
                    <div className="lss-pvf-inline">
                      <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => nudge(patch, state, 0.0001, 0)}>{text(copy, 'site.north')}</button>
                      <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => nudge(patch, state, -0.0001, 0)}>{text(copy, 'site.south')}</button>
                      <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => nudge(patch, state, 0, 0.0001)}>{text(copy, 'site.east')}</button>
                      <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => nudge(patch, state, 0, -0.0001)}>{text(copy, 'site.west')}</button>
                    </div>
                  </fieldset>
                  <label><input id="pin-confirm" type="checkbox" aria-invalid={errors.pin ? 'true' : undefined} aria-describedby={errors.pin ? 'pin-error' : undefined} checked={state.pinConfirmed} onChange={(event) => patch({ pinConfirmed: event.currentTarget.checked })} /> {text(copy, 'site.confirm')}</label>
                  {errors.pin ? <p id="pin-error" className="lss-pvf-error">{errors.pin}</p> : null}
                </>
              ) : null}
              <Field id="site-type" label={text(copy, 'site.type')} error={errors.siteType}>
                <select id="site-type" value={state.siteType} onChange={(event) => patch({ siteType: event.currentTarget.value })}>
                  <option value="">{text(copy, 'site.typePlaceholder')}</option>
                  {siteTypes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </Field>
            </section>
          ) : null}
          {state.step === 2 ? (
            <section>
              {config.demoMode || mapFailed || state.locationSkipped ? <SamplePlan title={text(copy, 'demo.planTitle')} note={mapFailed || state.locationSkipped ? text(copy, 'demo.mapFailed') : text(copy, 'demo.planNote')} /> : null}
              <p>{text(copy, 'plane.defaults')}</p>
              {state.planes.map((plane, index) => (
                <fieldset key={plane.id}>
                  <legend>{text(copy, 'plane.title', { index: index + 1 })}</legend>
                  <div className="lss-pvf-inline">
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => patchPlane(index, { mode: 'type' })}>{text(copy, 'plane.modeType')}</button>
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => patchPlane(index, { mode: 'draw' })}>{text(copy, 'plane.modeDraw')}</button>
                  </div>
                  {plane.mode === 'type' ? (
                    <Field id={`area-${index}`} label={text(copy, 'plane.area')} help={text(copy, 'plane.areaHelp')} error={errors[`area-${index}`]}>
                      <input id={`area-${index}`} inputMode="decimal" value={plane.typedArea} onInput={(event) => patchPlane(index, { typedArea: event.currentTarget.value })} />
                    </Field>
                  ) : (
                    <p id={`area-${index}`}>{text(copy, 'plane.drawHelp')} {prepared[index]?.area ? `${text(copy, 'plane.plan')}: ${formatNumber(prepared[index].area ?? 0)} ${text(copy, 'units.m2')}.` : ''} {errors[`area-${index}`] ?? ''}</p>
                  )}
                  <Field id={`mount-${index}`} label={text(copy, 'plane.mount')} error={errors[`mount-${index}`]}>
                    <select id={`mount-${index}`} value={plane.mount} onChange={(event) => {
                      const mount = event.currentTarget.value;
                      const flatTilt = numberFrom(assumptions, 'layout.flatTiltSouthDeg');
                      const untouched = plane.pitch === planePitchDefault(flatTilt, plane.mount) || plane.pitch === planePitchDefault(null, plane.mount);
                      const nextFlat = mount.startsWith('flat');
                      patchPlane(index, {
                        mount,
                        pitch: untouched ? planePitchDefault(flatTilt, mount) : plane.pitch,
                        flatLayout: nextFlat ? (plane.flatLayout || 'south') : plane.flatLayout,
                      });
                    }}>
                      <option value="">{text(copy, 'plane.mountPlaceholder')}</option>
                      {Object.entries({
                        pitched_tile: text(copy, 'mounts.pitched_tile'),
                        pitched_slate: text(copy, 'mounts.pitched_slate'),
                        pitched_metal: text(copy, 'mounts.pitched_metal'),
                        pitched_standing_seam: text(copy, 'mounts.pitched_standing_seam'),
                        flat_membrane: text(copy, 'mounts.flat_membrane'),
                        flat_concrete: text(copy, 'mounts.flat_concrete'),
                        flat_other: text(copy, 'mounts.flat_other'),
                      }).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                  </Field>
                  {plane.mount.startsWith('flat') ? (
                    <Field id={`flat-layout-${index}`} label={text(copy, 'plane.flatLayout')}>
                      <select id={`flat-layout-${index}`} value={plane.flatLayout || 'south'} onChange={(event) => {
                        const flatLayout = event.currentTarget.value === 'eastWest' ? 'eastWest' : 'south';
                        const tilt = numberFrom(assumptions, flatLayout === 'eastWest' ? 'layout.flatTiltEastWestDeg' : 'layout.flatTiltSouthDeg');
                        patchPlane(index, { flatLayout, pitch: tilt === null ? plane.pitch : String(tilt) });
                      }}>
                        <option value="south">{text(copy, 'plane.flatSouth')}</option>
                        <option value="eastWest">{text(copy, 'plane.flatEastWest')}</option>
                      </select>
                    </Field>
                  ) : null}
                  {plane.mount.startsWith('flat') ? (
                    <p>{plane.flatLayout === 'eastWest'
                      ? text(copy, 'plane.flatEastWestNote', {
                        tilt: formatNumber(numberFrom(assumptions, 'layout.flatTiltEastWestDeg') ?? 0, 0),
                        spacing: formatNumber(numberFrom(assumptions, 'layout.flatEastWestSpacingMm') ?? 0, 0),
                        longEdge: formatNumber(numberFrom(assumptions, 'layout.flatEastWestLongEdgeMm') ?? 0, 0),
                      })
                      : text(copy, 'plane.flatSouthNote', {
                        tilt: formatNumber(numberFrom(assumptions, 'layout.flatTiltSouthDeg') ?? 0, 0),
                        gap: formatNumber(numberFrom(assumptions, 'layout.flatSouthRowGapMm') ?? 0, 0),
                      })}</p>
                  ) : null}
                  <Field id={`pitch-${index}`} label={text(copy, 'plane.pitch')} help={text(copy, 'plane.pitchHelp')} error={errors[`pitch-${index}`]}>
                    <input id={`pitch-${index}`} inputMode="decimal" value={plane.pitch} onInput={(event) => patchPlane(index, { pitch: event.currentTarget.value })} />
                  </Field>
                  {plane.flatLayout === 'eastWest' && plane.mount.startsWith('flat') ? null : (
                    <Field id={`orientation-${index}`} label={text(copy, 'plane.orientation')} help={text(copy, 'plane.orientationHelp')} error={errors[`orientation-${index}`]}>
                      <input id={`orientation-${index}`} inputMode="decimal" value={plane.orientation} onInput={(event) => patchPlane(index, { orientation: event.currentTarget.value })} />
                    </Field>
                  )}
                  {plane.flatLayout === 'eastWest' && plane.mount.startsWith('flat') ? null : prepared[index]?.suggestion !== null && prepared[index]?.suggestion !== undefined ? (
                    <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => patchPlane(index, { orientation: String(Math.round(prepared[index].suggestion ?? 0)) })}>{text(copy, 'plane.suggest')}</button>
                  ) : null}
                  <Field id={`shading-${index}`} label={text(copy, 'plane.shading')}>
                    <select id={`shading-${index}`} value={plane.shading} onChange={(event) => patchPlane(index, { shading: event.currentTarget.value as PlaneDraft['shading'] })}>
                      {(['not_assessed', 'little', 'some', 'significant'] as const).map((level) => <option key={level} value={level}>{text(copy, `shading.${level}`)}</option>)}
                    </select>
                  </Field>
                  <Field id={`roof-shading-${index}`} label={text(copy, 'plane.roofShading')}>
                    <select id={`roof-shading-${index}`} value={roofShadingOf(plane.roofShading)} onChange={(event) => patchPlane(index, { roofShading: roofShadingOf(event.currentTarget.value) })}>
                      {(['none', 'partial', 'full'] as const).map((level) => <option key={level} value={level}>{text(copy, level === 'none' ? 'plane.shadeNone' : level === 'partial' ? 'plane.shadePartial' : 'plane.shadeFull')}</option>)}
                    </select>
                  </Field>
                  {roofShadingOf(plane.roofShading) === 'none' ? null : <p>{text(copy, 'plane.shadeNote')}</p>}
                  <p>{prepared[index]?.setback === 'collapsed'
                    ? text(copy, 'plane.setbackCollapsed', { setback: formatNumber(edgeSetbackM ?? 0, 1) })
                    : prepared[index]?.setback === 'applied'
                      ? text(copy, 'plane.setbackApplied', { setback: formatNumber(edgeSetbackM ?? 0, 1) })
                      : prepared[index]?.setback === 'design-stage'
                        ? text(copy, 'plane.setbackTyped', { setback: formatNumber(edgeSetbackM ?? 0, 1) })
                        : `${text(copy, 'plane.allowance')} ${text(copy, 'plane.usable')}`}</p>
                  <p>{prepared[index]?.moduleCount === null || prepared[index]?.moduleCount === undefined ? text(copy, 'plane.module') : text(copy, 'results.moduleCount', { count: prepared[index]?.moduleCount ?? 0 })}</p>
                  {state.planes.length > 1 ? <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => patch({ planes: state.planes.filter((_, planeIndex) => planeIndex !== index) })}>{text(copy, 'plane.remove')}</button> : null}
                </fieldset>
              ))}
              {state.planes.length < (numberFrom(assumptions, 'geometry.maxPlanes') ?? 4) ? (
                <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => patch({ planes: [...state.planes, emptyPlane(`plane-${state.planes.length + 1}`)] })}>{text(copy, 'plane.add')}</button>
              ) : null}
            </section>
          ) : null}
          {state.step === 3 ? (
            <section>
              <Field id="kwh" label={text(copy, 'energy.kwh')} help={text(copy, 'energy.kwhHelp')} error={errors.kwh}>
                <input id="kwh" inputMode="decimal" value={state.annualKwh} onInput={(event) => patch({ annualKwh: event.currentTarget.value })} />
              </Field>
              <Field id="spend" label={text(copy, 'energy.spend')} help={text(copy, 'energy.spendHelp')}>
                <input id="spend" inputMode="decimal" value={state.annualSpend} onInput={(event) => patch({ annualSpend: event.currentTarget.value })} />
              </Field>
              {load.source === 'derived' ? <p>{text(copy, 'energy.derived')}</p> : null}
              {economics.importPence !== null && economics.exportPence !== null ? (
                <p>{text(copy, 'energy.rateDefaults', { import: formatNumber(economics.importPence, 0), export: formatNumber(economics.exportPence, 0) })}</p>
              ) : null}
              <Field id="import" label={text(copy, 'energy.import')} help={text(copy, 'energy.importHelp')} error={errors.import}>
                <input id="import" inputMode="decimal" value={state.importRate} onInput={(event) => patch({ importRate: event.currentTarget.value })} />
              </Field>
              <label><input type="checkbox" checked={state.usePence} onChange={(event) => patch({ usePence: event.currentTarget.checked })} /> {text(copy, 'energy.unitToggle')}</label>
              <Field id="export" label={text(copy, 'energy.export')} help={text(copy, 'energy.exportHelp')}>
                <input id="export" inputMode="decimal" value={state.exportRate} onInput={(event) => patch({ exportRate: event.currentTarget.value })} />
              </Field>
              <Field id="profile" label={text(copy, 'profiles.label')} error={errors.profile}>
                <select id="profile" value={state.operatingProfile} onChange={(event) => {
                  const value = event.currentTarget.value;
                  const operatingProfile = value === 'always' || value === 'sevenday' || value === 'domestic' ? value : 'weekday';
                  patch({ operatingProfile });
                }}>
                  {(['weekday', 'always', 'sevenday', 'domestic'] as const).map((id) => <option key={id} value={id}>{text(copy, `profiles.${id}`)}</option>)}
                </select>
              </Field>
              <p>{text(copy, 'profiles.halfHourly')}</p>
              <p>{text(copy, 'energy.exportShare', { percent: formatNumber((economics.exportShare ?? numberFrom(assumptions, 'profile.exportShare') ?? 0) * 100, 0) })}</p>
            </section>
          ) : null}
          {state.step === 4 ? (
            <section>
              <fieldset>
                <legend>{text(copy, 'design.roof')}</legend>
                <label><input type="radio" name="sizing" checked={state.sizing === 'roof'} onChange={() => patch({ sizing: 'roof' })} /> {text(copy, 'design.roof')}</label>
                <label><input type="radio" name="sizing" checked={state.sizing === 'match'} onChange={() => patch({ sizing: 'match' })} /> {text(copy, 'design.match')}</label>
              </fieldset>
              <p>{text(copy, 'design.matchHelp')}</p>
              <Field id="user-kwp" label={text(copy, 'design.kwp')} help={text(copy, 'design.kwpHelp')}>
                <input id="user-kwp" inputMode="decimal" value={state.userKwp} onInput={(event) => patch({ userKwp: event.currentTarget.value })} />
              </Field>
              {state.userKwp.trim() === '' && density.kwpPerM2 !== null && view.kwp !== null ? (
                <p>
                  {text(copy, 'design.workingDensity', { density: formatNumber(density.kwpPerM2, 3) })} {text(copy, 'costs.sizeFromArea', { kwp: formatNumber(view.kwp, 1) })}
                </p>
              ) : null}
              <details>
                <summary>{text(copy, 'design.advanced')}</summary>
                <Field id="kmatch" label={text(copy, 'design.kMatch')}>
                  <input id="kmatch" inputMode="decimal" value={state.kMatch} onInput={(event) => patch({ kMatch: event.currentTarget.value })} />
                </Field>
                <Field id="loss" label={text(copy, 'design.loss')} help={text(copy, 'design.lossHelp')}>
                  <input id="loss" inputMode="decimal" value={state.lossPercent} onInput={(event) => patch({ lossPercent: event.currentTarget.value })} />
                </Field>
                <Field id="capex" label={text(copy, 'design.capex')} help={text(copy, 'design.capexHelp')}>
                  <input id="capex" inputMode="decimal" value={state.userCapex} onInput={(event) => patch({ userCapex: event.currentTarget.value })} />
                </Field>
                <p>{text(copy, 'design.mounting')}</p>
              </details>
              <fieldset id="ppa-question" tabIndex={-1} aria-invalid={errors.ppa ? 'true' : undefined} aria-describedby={errors.ppa ? 'ppa-error' : undefined}>
                <legend>{text(copy, 'nzc.question')}</legend>
                <label><input type="radio" name="ppa" checked={state.ppaNeeded === 'yes'} onChange={() => patch({ ppaNeeded: 'yes' })} /> {text(copy, 'design.yes')}</label>
                <label><input type="radio" name="ppa" checked={state.ppaNeeded === 'no'} onChange={() => patch({ ppaNeeded: 'no' })} /> {text(copy, 'design.no')}</label>
                {errors.ppa ? <p id="ppa-error" className="lss-pvf-error">{errors.ppa}</p> : null}
              </fieldset>
              {state.ppaNeeded === 'yes' ? (
                <aside>
                  <p>{text(copy, 'nzc.sentence')}</p>
                  <p><a href="https://nzcsolar.co.uk/">{text(copy, 'nzc.link')}</a></p>
                </aside>
              ) : null}
            </section>
          ) : null}
          {state.step === 5 ? (
            <section>
              <h2 id="lss-pvf-results-start">{text(copy, 'results.title')}</h2>
              {yieldStatus === 'error' ? (
                <p>
                  {yieldError || text(copy, 'errors.pvgis')} {text(copy, 'results.yieldContinue')}
                  <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => setRetry((value) => value + 1)}>{text(copy, 'actions.retry')}</button>
                </p>
              ) : null}
              {blocked ? <p>{text(copy, 'results.shade')}</p> : null}
              {costLine ? <p className="lss-pvf-badge">{costLine}</p> : null}
              <DefaultsUsed
                copy={copy}
                state={state}
                loadAssumed={view.loadAssumed}
                importRate={economics.importPence !== null ? String(economics.importPence) : '28'}
                exportRate={economics.exportPence !== null ? String(economics.exportPence) : '9'}
                days={String(economics.profileDays ?? 5)}
                start={String(economics.profileStart ?? 8)}
                end={String(economics.profileEnd ?? 18)}
                weekend={String(economics.profileWeekend ?? 0)}
                onEdit={(step, field) => {
                  setErrors({});
                  patch({ step });
                  window.setTimeout(() => {
                    const node = document.getElementById(field);
                    node?.scrollIntoView({ block: 'center' });
                    if (node instanceof HTMLElement) node.focus();
                  }, 0);
                }}
              />
              <Field id="results-kwh" label={text(copy, 'energy.kwh')} help={view.loadAssumed ? text(copy, 'results.assumedUse') : text(copy, 'energy.kwhHelp')}>
                <input id="results-kwh" inputMode="decimal" value={state.annualKwh || (view.annualKwh === null ? '' : String(Math.round(view.annualKwh)))} onInput={(event) => patch({ annualKwh: event.currentTarget.value })} />
              </Field>
              <div className="lss-pvf-kpis">
                <Kpi icon="sun" label={text(copy, 'results.size')} value={view.kwp === null ? null : `${formatNumber(view.kwp, 1)} kWp`} hint={text(copy, 'tbc.consultation')} />
                <Kpi icon="bolt" label={text(copy, 'results.generation')} value={view.annualKwh === null ? null : `${formatNumber(view.annualKwh)} kWh`} hint={text(copy, 'results.generationUnknown')} />
                <Kpi icon="leaf" label={text(copy, 'results.split')} value={splitLine} hint={text(copy, 'results.generationUnknown')} />
                {lines.showMoney ? <Kpi icon="pound" label={text(copy, 'costs.year1')} value={year1Text} hint={text(copy, 'costs.notYet')} /> : null}
                {lines.showMoney ? <Kpi icon="leaf" label={text(copy, 'costs.payback')} value={lines.payback} hint={text(copy, 'costs.notYet')} /> : null}
              </div>
              {density.workingDefault && state.userKwp.trim() === '' && view.kwp !== null ? <p>{text(copy, 'design.workingDensity', { density: formatNumber(density.kwpPerM2 ?? 0, 3) })}</p> : null}
              <p>{text(copy, 'energy.profileRecorded', { name: text(copy, `profiles.${state.operatingProfile || 'weekday'}`) })}</p>
              <p>{text(copy, 'energy.exportShare', { percent: formatNumber((economics.exportShare ?? numberFrom(assumptions, 'profile.exportShare') ?? 0) * 100, 0) })}</p>
              <p>{text(copy, 'profiles.halfHourly')}</p>
              {state.planes.some((plane) => roofShadingOf(plane.roofShading) !== 'none') ? <p>{text(copy, 'plane.shadeNote')}</p> : null}
              {prepared.some((plane) => plane.setback === 'collapsed') ? <p>{text(copy, 'plane.setbackCollapsed', { setback: formatNumber(edgeSetbackM ?? 0, 1) })}</p> : null}
              {prepared.some((plane) => plane.setback === 'design-stage') ? <p>{text(copy, 'plane.setbackTyped', { setback: formatNumber(edgeSetbackM ?? 0, 1) })}</p> : null}
              {costLine ? <p className="lss-pvf-cost-line">{costLine}</p> : null}
              <SummaryStrip
                copy={copy}
                view={view}
                lines={lines}
                selfKwh={split.selfKwh}
                exportKwh={split.exportKwh}
                year1Text={year1Text}
                battery={state.batteryOn && battery?.scenario ? {
                  mode: state.batteryMode,
                  onMode: (mode) => patch({ batteryMode: mode }),
                  year1: battery.scenario.withBattery,
                  payback: battery.scenario.paybackLow === null || battery.scenario.paybackHigh === null ? lines.payback : `${formatNumber(battery.scenario.paybackLow, 1)} to ${formatNumber(battery.scenario.paybackHigh, 1)} years`,
                  onSitePct: (battery.scenario.year.onSiteKwh / battery.scenario.year.generationKwh) * 100,
                } : null}
              />
              {usageNudge ? (
                <p className="lss-pvf-nudge">
                  <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" aria-controls="results-kwh" onClick={focusAnnualUse}>
                    {text(copy, 'results.useNudge')}
                  </button>
                </p>
              ) : null}
              {view.monthlyKwh ? (
                <MonthlyChart
                  title={text(copy, 'costs.chartMonthly')}
                  values={view.monthlyKwh}
                  labels={list(copy, 'costs.months')}
                  money={(() => {
                    const importGbp = rateInPounds(state.importRate, state.usePence);
                    const exportGbp = rateInPounds(state.exportRate, state.usePence);
                    if (!view.balance || importGbp === null || exportGbp === null) return null;
                    const rows = view.balance.monthlyGenerationKwh.map((generation, index) => ({
                      label: list(copy, 'costs.months')[index] ?? '',
                      generation,
                      load: view.balance?.monthlyLoadKwh[index] ?? 0,
                    }));
                    const total = view.balance.selfConsumedKwh + view.balance.exportedKwh;
                    return monthlyMoney(rows, importGbp, exportGbp, total > 0 ? view.balance.exportedKwh / total : null);
                  })()}
                  copy={copy}
                />
              ) : null}
              <h3>{text(copy, 'costs.title')}</h3>
              {lines.showMoney ? (
                <div className="lss-pvf-kpis">
                  <Kpi icon="pound" label={text(copy, 'costs.capex')} value={lines.capex} hint={text(copy, 'costs.notYet')} />
                  <Kpi icon="bolt" label={text(copy, 'costs.year1')} value={year1Text} hint={text(copy, 'costs.notYet')} />
                  <Kpi icon="sun" label={text(copy, 'costs.payback')} value={lines.payback} hint={text(copy, 'costs.notYet')} />
                  {lines.cumulative && lines.cumulativeBasis === 'net' ? <Kpi icon="leaf" label={lines.cumulativeLabel} value={lines.cumulative} hint={text(copy, 'costs.notYet')} /> : null}
                </div>
              ) : <p>{text(copy, 'costs.notYet')}</p>}
              {lines.cumulative && lines.cumulativeBasis === 'gross' ? <p>{lines.cumulativeLabel}: {lines.cumulative}</p> : null}
              {lines.gridLine ? <p>{lines.gridLine}</p> : null}
              {lines.exclusions ? <p>{lines.exclusions}</p> : null}
              {lines.showMoney ? <p id="lss-pvf-figures-short">{figuresShort}</p> : null}
              {battery?.offer ? (
                <BatteryPanel
                  copy={copy}
                  state={state}
                  offer={battery.offer}
                  scenario={battery.scenario}
                  settings={battery.settings}
                  solarOnSite={view.balance && view.balance.generationKwh > 0 ? (view.balance.selfConsumedKwh / view.balance.generationKwh) * 100 : null}
                  solarExport={view.balance && view.balance.generationKwh > 0 ? (view.balance.exportedKwh / view.balance.generationKwh) * 100 : null}
                  solarCapex={lines.capex}
                  solarYear1={lines.year1}
                  solarPayback={lines.payback}
                  onChange={(partial) => patch(partial)}
                />
              ) : null}
              {lines.tariff.filter((line) => line.includes('rate used')).map((line) => <p key={line}>{line}</p>)}
              {money.cashflow && money.cashflow.length > 1 && (lines.capex || lines.cumulative) ? (
                <section className="lss-pvf-chart">
                  <h3>{text(copy, 'costs.chartCash')}</h3>
                  <p>{text(copy, 'costs.chartCashHelp')}</p>
                  <CashflowChart
                    points={money.cashflow}
                    breakeven={money.breakevenYear}
                    breakevenLabel={money.breakevenYear === null ? '' : text(copy, 'costs.breakevenMark', { year: money.breakevenYear })}
                    compare={state.batteryOn && state.batteryMode === 'battery' ? battery?.scenario?.cashflow ?? null : null}
                    compareLabel={text(copy, 'costs.batteryBoth')}
                  />
                </section>
              ) : null}
              <Charts
                copy={copy}
                view={view}
                hideMonthly={Boolean(view.monthlyKwh)}
                importGbp={rateInPounds(state.importRate, state.usePence)}
                exportGbp={rateInPounds(state.exportRate, state.usePence)}
                selfKwh={state.batteryOn && battery?.scenario ? battery.scenario.year.directKwh : money.selfKwh}
                exportKwh={state.batteryOn && battery?.scenario ? battery.scenario.year.exportKwh : money.exportKwh}
                batteryKwh={state.batteryOn && battery?.scenario ? battery.scenario.year.dischargeKwh : 0}
                batteryHours={state.batteryOn && battery?.scenario ? { summer: battery.scenario.summer, winter: battery.scenario.winter } : null}
              />
              <h3 id="lss-pvf-figures-full">{text(copy, 'costs.figuresTitle')}</h3>
              <p>{figuresFull}</p>
              <ul className="lss-pvf-sources" aria-label={text(copy, 'sources.listLabel')}>
                {sources.map((item) => (
                  <li key={item.id}>
                    <p>{item.label}</p>
                    <p>{text(copy, 'sources.sourceLabel')}: {item.source}</p>
                    {item.checked ? <p>{text(copy, 'sources.checked', { date: item.checked })}</p> : null}
                  </li>
                ))}
              </ul>
              <h3>{text(copy, 'results.assumptionsTitle')}</h3>
              <table className="lss-pvf-assumptions">
                <tbody>
                  {assumptionRows(assumptionSentences(assumptions, copy)).map((row) => (
                    <tr key={row.label}><th scope="row">{row.label}</th><td>{row.value}</td></tr>
                  ))}
                  {state.batteryOn && battery?.scenario ? (
                    <tr>
                      <th scope="row">{text(copy, 'costs.batteryTitle')}</th>
                      <td>{text(copy, 'costs.batteryAssumption', { size: formatNumber(battery.scenario.capacityKwh, 0), efficiency: formatNumber(battery.settings.efficiency * 100, 0), rate: formatNumber(battery.settings.gbpPerKwh, 0) })}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
              <h3>{text(copy, 'results.cannotTitle')}</h3>
              <ul>{list(copy, 'results.cannot').map((item) => <li key={item}>{item}</li>)}</ul>
              <p>{text(copy, 'results.cannotClose')}</p>
              <p>{text(copy, 'disclaimer.full')}</p>
              <h3>{text(copy, 'journey.title')}</h3>
              <ol className="lss-pvf-journey">
                {journey.map((step, index) => (
                  <li key={step.id}>
                    <p className="lss-pvf-journey-title"><span aria-hidden="true">{index + 1}</span> {step.title}</p>
                    <p>{step.sentence}</p>
                    {step.timing ? <p className="lss-pvf-journey-timing">{step.timing}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {state.step === 6 ? (
            <section>
              <h2 id="lss-pvf-enquiry">{text(copy, 'report.title')}</h2>
              <fieldset className="lss-pvf-enquiry-figures">
                <legend>{text(copy, 'enquiry.title')}</legend>
                <p>{text(copy, 'enquiry.help')}</p>
                <Field id="enquiry-postcode" label={text(copy, 'enquiry.postcode')}>
                  <input id="enquiry-postcode" autocomplete="postal-code" value={state.enquiry.postcode} onInput={(event) => patchEnquiry(setState, { postcode: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-area" label={text(copy, 'enquiry.area')}>
                  <input id="enquiry-area" value={state.enquiry.area} onInput={(event) => patchEnquiry(setState, { area: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-roof" label={text(copy, 'enquiry.roof')}>
                  <input id="enquiry-roof" value={state.enquiry.roofType} onInput={(event) => patchEnquiry(setState, { roofType: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-kwp" label={text(copy, 'enquiry.kwp')}>
                  <input id="enquiry-kwp" value={state.enquiry.kwp} onInput={(event) => patchEnquiry(setState, { kwp: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-generation" label={text(copy, 'enquiry.generation')}>
                  <input id="enquiry-generation" value={state.enquiry.annualGeneration} onInput={(event) => patchEnquiry(setState, { annualGeneration: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-use" label={text(copy, 'enquiry.use')}>
                  <input id="enquiry-use" value={state.enquiry.annualUse} onInput={(event) => patchEnquiry(setState, { annualUse: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-year1" label={text(copy, 'enquiry.year1')}>
                  <input id="enquiry-year1" value={state.enquiry.year1Saving} onInput={(event) => patchEnquiry(setState, { year1Saving: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-cost" label={text(copy, 'enquiry.cost')}>
                  <input id="enquiry-cost" value={state.enquiry.costRange} onInput={(event) => patchEnquiry(setState, { costRange: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-profile" label={text(copy, 'enquiry.profile')}>
                  <input id="enquiry-profile" value={state.enquiry.profile} onInput={(event) => patchEnquiry(setState, { profile: event.currentTarget.value })} />
                </Field>
                <Field id="enquiry-shading" label={text(copy, 'plane.roofShading')}>
                  <input id="enquiry-shading" value={state.enquiry.shading} onInput={(event) => patchEnquiry(setState, { shading: event.currentTarget.value })} />
                </Field>
                {state.enquiry.showBattery ? (
                  <Field id="enquiry-battery" label={text(copy, 'enquiry.battery')}>
                    <input id="enquiry-battery" value={state.enquiry.battery} onInput={(event) => patchEnquiry(setState, { battery: event.currentTarget.value })} />
                  </Field>
                ) : null}
              </fieldset>
              <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={downloadPdf}>{text(copy, 'report.download')}</button>
              {config.flags.pdfRequiresLead && !state.ref ? <p>{text(copy, 'report.locked')}</p> : null}
              <Field id="name" label={text(copy, 'form.name')} error={errors.name}>
                <input id="name" autocomplete="name" value={state.lead.name} onInput={(event) => patchLead(setState, { name: event.currentTarget.value })} />
              </Field>
              <Field id="organisation" label={text(copy, 'form.organisation')} error={errors.organisation}>
                <input id="organisation" autocomplete="organization" value={state.lead.organisation} onInput={(event) => patchLead(setState, { organisation: event.currentTarget.value })} />
              </Field>
              <Field id="role" label={text(copy, 'form.role')} error={errors.role}>
                <select id="role" value={state.lead.role} onChange={(event) => patchLead(setState, { role: event.currentTarget.value })}>
                  <option value="">{text(copy, 'form.rolePlaceholder')}</option>
                  {Object.entries({ owner: text(copy, 'roles.owner'), landlord: text(copy, 'roles.landlord'), developer: text(copy, 'roles.developer'), facilities: text(copy, 'roles.facilities'), consultant: text(copy, 'roles.consultant'), other: text(copy, 'roles.other') }).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </Field>
              <Field id="email" label={text(copy, 'form.email')} error={errors.email}>
                <input id="email" autocomplete="email" type="email" value={state.lead.email} onInput={(event) => patchLead(setState, { email: event.currentTarget.value })} />
              </Field>
              <Field id="phone" label={text(copy, 'form.phone')} help={text(copy, 'form.phoneHelp')}>
                <input id="phone" autocomplete="tel" value={state.lead.phone} onInput={(event) => patchLead(setState, { phone: event.currentTarget.value })} />
              </Field>
              <Field id="timescale" label={text(copy, 'form.timescale')}>
                <select id="timescale" value={state.lead.timescale} onChange={(event) => patchLead(setState, { timescale: event.currentTarget.value })}>
                  <option value="">{text(copy, 'form.timescalePlaceholder')}</option>
                  {Object.entries({ exploring: text(copy, 'timescales.exploring'), m12: text(copy, 'timescales.m12'), m6: text(copy, 'timescales.m6'), now: text(copy, 'timescales.now') }).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </Field>
              <fieldset>
                <legend>{text(copy, 'form.interests')}</legend>
                {(['design', 'installation', 'om', 'inherited'] as const).map((interest) => (
                  <label key={interest}>
                    <input
                      type="checkbox"
                      checked={state.lead.interests.includes(interest)}
                      onChange={(event) => {
                        const interests = event.currentTarget.checked
                          ? [...state.lead.interests, interest]
                          : state.lead.interests.filter((item) => item !== interest);
                        patchLead(setState, { interests });
                      }}
                    /> {text(copy, `interests.${interest}`)}
                  </label>
                ))}
              </fieldset>
              <Field id="message" label={text(copy, 'form.message')}>
                <textarea id="message" maxLength={2000} value={state.lead.message} onInput={(event) => patchLead(setState, { message: event.currentTarget.value })} />
              </Field>
              <p>
                {text(copy, 'privacy.sentence')} <a href={config.privacyNoticeUrl}>{text(copy, 'privacy.link')}</a>
                {termsUrl ? <> <a href={termsUrl}>{text(copy, 'footer.terms')}</a></> : null}
              </p>
              <p>{text(copy, 'privacy.session')}</p>
              <label><input type="checkbox" checked={state.lead.marketing} onChange={(event) => patchLead(setState, { marketing: event.currentTarget.checked })} /> {text(copy, 'marketing.label')}</label>
              {state.ppaNeeded === 'yes' ? (
                <label><input type="checkbox" checked={state.lead.nzc} onChange={(event) => patchLead(setState, { nzc: event.currentTarget.checked })} /> {text(copy, 'nzc.checkbox')}</label>
              ) : null}
              {state.ppaNeeded === 'yes' ? <p>{text(copy, 'nzc.notSent')}</p> : null}
              {config.turnstileSiteKey ? (
                <Turnstile siteKey={config.turnstileSiteKey} label={text(copy, 'form.security')} onToken={(token) => patchLead(setState, { turnstileToken: token })} />
              ) : null}
              {errors.turnstile ? <p className="lss-pvf-error">{errors.turnstile}</p> : null}
              <div className="lss-pvf-honeypot">
                <label for="company_website">{text(copy, 'form.honeypot')}</label>
                <input id="company_website" tabIndex={-1} autocomplete="off" value={state.lead.honeypot} onInput={(event) => patchLead(setState, { honeypot: event.currentTarget.value })} />
              </div>
              <div className="lss-pvf-submit">
                <button type="button" className="lss-pvf-btn lss-pvf-btn-primary" disabled={submitting} onClick={submitLead}>{text(copy, 'form.submit')}</button>
              </div>
              {state.ref ? <p className="lss-pvf-followup">{text(copy, 'report.success')}</p> : null}
              {notice && !state.ref ? <p>{notice}</p> : null}
              {state.ref ? <p>{text(copy, 'report.reference', { ref: state.ref })}</p> : null}
              {config.consultationUrl && state.ref ? <p><a href={config.consultationUrl}>{text(copy, 'report.next')}</a></p> : null}
            </section>
          ) : null}
          <div className="lss-pvf-actions">
            {state.step > 0 ? <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={() => go(state.step - 1)}>{text(copy, 'actions.back')}</button> : null}
            {state.step === 0 ? <button type="button" className="lss-pvf-btn lss-pvf-btn-primary" onClick={() => go(1)}>{text(copy, 'intro.start')}</button> : null}
            {state.step > 0 && state.step < 6 ? <button type="button" className="lss-pvf-btn lss-pvf-btn-primary" onClick={() => go(state.step + 1)}>{state.step === 5 ? text(copy, 'enquiry.cta') : text(copy, 'actions.next')}</button> : null}
          </div>
        </div>
        <Results
          copy={copy}
          view={view}
          lines={lines}
          yieldStatus={yieldStatus}
          yieldError={yieldError}
          blocked={blocked}
          onRetry={() => setRetry((value) => value + 1)}
          selfKwh={split.selfKwh}
          exportKwh={split.exportKwh}
          year1Value={year1Text}
          paybackValue={state.batteryOn && state.batteryMode === 'battery' && battery?.scenario ? paybackRange(battery.scenario.paybackLow, battery.scenario.paybackHigh) : null}
          figuresNote={figuresShort}
        />
      </div>
      <div className="lss-pvf-summary" aria-hidden="false">
        <p>{view.annualKwh !== null ? text(copy, 'results.generation') : text(copy, 'results.waiting')}</p>
        {view.annualKwh !== null ? <strong><CountUp value={view.annualKwh} format={(n) => `${formatNumber(n, 0)} kWh`} /></strong> : null}
        {year1Text ? <p>{text(copy, 'costs.year1')}: {year1Text}</p> : null}
      </div>
      <footer className="lss-pvf-footer">
        {config.logos?.mark ? <img className="lss-pvf-logo lss-pvf-logo-mark" src={config.logos.mark} alt="" /> : null}
        <p>{pvgisAttribution(text(copy, 'footer.pvgis'), view.radiationDb || 'PVGIS', view.yearMin && view.yearMax ? `${view.yearMin}–${view.yearMax}` : '')}</p>
        <p>{text(copy, 'footer.postcodes')}</p>
        {config.tiles?.imagery?.available ? null : <p>{text(copy, 'footer.imagery')}</p>}
        <p>
          <a href={config.privacyNoticeUrl}>{text(copy, 'footer.privacy')}</a>
          {termsUrl ? <> <a href={termsUrl}>{text(copy, 'footer.terms')}</a></> : null}
        </p>
        {config.contact.email ? <p><a href={`mailto:${config.contact.email}`}>{config.contact.email}</a></p> : null}
        {config.contact.phone ? <p>{config.contact.phone}</p> : null}
      </footer>
    </div>
  );
}

function KpiIcon({ name }: { name: 'sun' | 'bolt' | 'pound' | 'leaf' }) {
  if (name === 'sun') {
    return <svg className="lss-pvf-kpi-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="#52D11E" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" stroke="#52D11E" stroke-width="2" /></svg>;
  }
  if (name === 'bolt') {
    return <svg className="lss-pvf-kpi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="#52D11E" /></svg>;
  }
  if (name === 'leaf') {
    return <svg className="lss-pvf-kpi-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 12 4 20 4c0 8-6 15-15 15z" fill="#52D11E" /></svg>;
  }
  return <svg className="lss-pvf-kpi-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#52D11E" stroke-width="2" /><text x="12" y="16" text-anchor="middle" fill="#52D11E" font-size="12">£</text></svg>;
}

function Kpi({ icon, label, value, hint }: { icon: 'sun' | 'bolt' | 'pound' | 'leaf'; label: string; value: string | null; hint: string }) {
  return (
    <div className="lss-pvf-kpi">
      <p><KpiIcon name={icon} /> {label}</p>
      {value === null ? <p className="lss-pvf-placeholder">{hint}</p> : <strong>{value}</strong>}
    </div>
  );
}

function Results({
  copy,
  view,
  lines,
  yieldStatus,
  yieldError,
  blocked,
  onRetry,
  selfKwh = null,
  exportKwh = null,
  figuresNote = '',
  year1Value = null,
  paybackValue = null,
}: {
  copy: CopyTree;
  view: ReturnType<typeof buildAssessment>;
  lines: ReturnType<typeof costLines>;
  yieldStatus: string;
  yieldError: string;
  blocked: boolean;
  onRetry: () => void;
  selfKwh?: number | null;
  exportKwh?: number | null;
  figuresNote?: string;
  year1Value?: string | null;
  paybackValue?: string | null;
}) {
  const self = selfKwh ?? view.balance?.selfConsumedKwh ?? null;
  const exported = exportKwh ?? view.balance?.exportedKwh ?? null;
  const splitText = self !== null && exported !== null ? text(copy, 'results.selfLine', { self: formatNumber(self), exported: formatNumber(exported) }) : null;
  return (
    <aside className="lss-pvf-results" aria-label={text(copy, 'results.title')}>
      <h2>{text(copy, 'results.title')}</h2>
      {yieldStatus === 'loading' ? <p>{text(copy, 'results.loading')}</p> : null}
      <Figure label={text(copy, 'results.size')} detail={view.moduleCount === null ? text(copy, 'plane.module') : text(copy, 'results.yourArea')} value={view.kwp === null ? null : `${formatNumber(view.kwp, 1)} ${text(copy, 'units.kwp')}`} placeholder={text(copy, 'tbc.consultation')} />
      <Figure label={text(copy, 'results.generation')} detail={text(copy, 'results.generationNote')} value={view.annualKwh === null ? null : `${formatNumber(view.annualKwh)} ${text(copy, 'units.kwh')}`} placeholder={blocked ? text(copy, 'results.shade') : yieldStatus === 'error' ? yieldError || text(copy, 'errors.pvgis') : text(copy, 'results.generationUnknown')} note={view.annualLow !== null && view.annualHigh !== null ? text(copy, 'results.range', { low: formatNumber(view.annualLow), high: formatNumber(view.annualHigh) }) : undefined} />
      {yieldStatus === 'error' ? <button type="button" className="lss-pvf-btn lss-pvf-btn-secondary" onClick={onRetry}>{text(copy, 'actions.retry')}</button> : null}
      <Figure label={text(copy, 'results.yield')} detail={view.annualKwh === null && view.specificYield !== null ? text(copy, 'results.yieldWhenSizeUnknown') : pvgisAttribution(text(copy, 'footer.pvgis'), view.radiationDb || 'PVGIS', view.yearMin && view.yearMax ? `${view.yearMin}–${view.yearMax}` : '')} value={view.specificYield === null ? null : `${formatNumber(view.specificYield)} ${text(copy, 'results.yieldUnit')}`} placeholder={text(copy, 'results.waiting')} />
      <Figure label={text(copy, 'results.split')} detail={text(copy, 'results.profileSource')} value={splitText} placeholder={text(copy, 'results.generationUnknown')} />
      {lines.showMoney ? <Figure label={text(copy, 'costs.year1')} detail={text(copy, 'costs.indicative')} value={year1Value ?? lines.year1} placeholder={text(copy, 'costs.notYet')} /> : <p>{text(copy, 'costs.notYet')}</p>}
      {lines.showMoney ? <Figure label={text(copy, 'costs.payback')} detail={text(copy, 'costs.indicative')} value={paybackValue ?? lines.payback} placeholder={text(copy, 'costs.notYet')} /> : null}
      {lines.showMoney && figuresNote ? <p>{figuresNote}</p> : null}
      {lines.cumulative && lines.cumulativeBasis === 'net' ? <Figure label={lines.cumulativeLabel} detail={text(copy, 'costs.indicative')} value={lines.cumulative} placeholder={text(copy, 'costs.notYet')} /> : null}
      {lines.cumulative && lines.cumulativeBasis === 'gross' ? <p>{lines.cumulativeLabel}: {lines.cumulative}</p> : null}
      <Figure label={text(copy, 'costs.carbonAnnual')} detail={lines.carbonSource || text(copy, 'costs.carbonHidden')} value={lines.carbonAnnual} placeholder={text(copy, 'costs.carbonHidden')} />
      <p>{text(copy, 'results.confidenceTitle')}: {view.confidence.rating ? text(copy, `results.confidence${capitalise(view.confidence.rating)}`) : text(copy, 'tbc.consultation')}</p>
      <p>{text(copy, 'results.confidenceNote')}</p>
    </aside>
  );
}

function moneyRange(low: number | null, high: number | null): string {
  if (low === null || high === null) return '—';
  if (Math.abs(low - high) < 1) return formatGbp(low);
  return `${formatGbp(low)} to ${formatGbp(high)}`;
}

function paybackRange(low: number | null, high: number | null): string {
  if (low === null || high === null) return '—';
  if (Math.abs(low - high) < 0.05) return `${formatNumber(low, 1)} years`;
  return `${formatNumber(low, 1)} to ${formatNumber(high, 1)} years`;
}

function BatteryPanel({
  copy,
  state,
  offer,
  scenario,
  settings,
  solarOnSite,
  solarExport,
  solarCapex,
  solarYear1,
  solarPayback,
  onChange,
}: {
  copy: CopyTree;
  state: ToolState;
  offer: { triggered: boolean; suggestedKwh: number; share: number };
  scenario: BatteryScenario | null;
  settings: BatterySettings;
  solarOnSite: number | null;
  solarExport: number | null;
  solarCapex: string | null;
  solarYear1: string | null;
  solarPayback: string | null;
  onChange: (partial: Partial<ToolState>) => void;
}) {
  if (!offer.triggered && !state.batteryAsked && !state.batteryOn) {
    return <p><button type="button" className="lss-pvf-link" onClick={() => onChange({ batteryAsked: true })}>{text(copy, 'costs.batteryAdd')}</button></p>;
  }
  const open = state.batteryOn && scenario;
  return (
    <section id="lss-pvf-battery" className="lss-pvf-battery" aria-label={text(copy, 'costs.batteryTitle')}>
      <h3>{offer.triggered ? text(copy, 'costs.batteryTitle') : text(copy, 'costs.batteryAdd')}</h3>
      <p>{offer.triggered ? text(copy, 'costs.batteryIntro') : text(copy, 'costs.batteryBelow')}</p>
      <label className="lss-pvf-field" htmlFor="battery-kwh">
        <span>{text(copy, 'costs.batterySize')}</span>
        <input
          id="battery-kwh"
          inputMode="decimal"
          value={state.batteryKwh === '' ? String(offer.suggestedKwh) : state.batteryKwh}
          onInput={(event) => onChange({ batteryKwh: event.currentTarget.value })}
        />
      </label>
      <p className="lss-pvf-help">{text(copy, 'costs.batterySizeHelp')}</p>
      <label className="lss-pvf-check">
        <input
          type="checkbox"
          checked={state.batteryOn}
          onChange={(event) => onChange({ batteryOn: event.currentTarget.checked, batteryMode: event.currentTarget.checked ? 'battery' : 'pv', batteryAsked: true })}
        />
        <span>{text(copy, 'costs.batteryShow')}</span>
      </label>
      {open ? (
        <table id="lss-pvf-compare" className="lss-pvf-compare">
          <caption>{text(copy, 'costs.batteryBoth')}</caption>
          <thead>
            <tr>
              <th scope="col"></th>
              <th scope="col">{text(copy, 'costs.batteryOnly')}</th>
              <th scope="col">{text(copy, 'costs.batteryBoth')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{text(copy, 'costs.batteryOnSite')}</th>
              <td>{solarOnSite === null ? '—' : `${formatNumber(solarOnSite, 0)}%`}</td>
              <td>{formatNumber((scenario.year.onSiteKwh / scenario.year.generationKwh) * 100, 0)}%</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.batteryExport')}</th>
              <td>{solarExport === null ? '—' : `${formatNumber(solarExport, 0)}%`}</td>
              <td>{formatNumber((scenario.year.exportKwh / scenario.year.generationKwh) * 100, 0)}%</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.batteryExtra')}</th>
              <td>—</td>
              <td>{formatNumber(scenario.year.dischargeKwh, 0)} kWh</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.year1')}</th>
              <td>{solarYear1 ?? formatGbp(scenario.pvYear1)}</td>
              <td>{formatGbp(scenario.withBattery)}</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.batteryExtraSaving')}</th>
              <td>—</td>
              <td>{formatGbp(scenario.extra)}</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.batteryCost')}</th>
              <td>—</td>
              <td>{formatGbp(scenario.batteryCost)}</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.batterySystem')}</th>
              <td>{solarCapex ?? '—'}</td>
              <td>{moneyRange(scenario.capexLow, scenario.capexHigh)}</td>
            </tr>
            <tr>
              <th scope="row">{text(copy, 'costs.batteryPayback')}</th>
              <td>{solarPayback ?? '—'}</td>
              <td>{paybackRange(scenario.paybackLow, scenario.paybackHigh)}</td>
            </tr>
          </tbody>
        </table>
      ) : null}
      <p className="lss-pvf-help">{text(copy, 'costs.batteryAssumption', { size: formatNumber(open ? scenario.capacityKwh : offer.suggestedKwh, 0), efficiency: formatNumber(settings.efficiency * 100, 0), rate: formatNumber(settings.gbpPerKwh, 0) })}</p>
    </section>
  );
}

function SummaryStrip({
  copy,
  view,
  lines,
  selfKwh,
  exportKwh,
  year1Text,
  battery = null,
}: {
  copy: CopyTree;
  view: ReturnType<typeof buildAssessment>;
  lines: ReturnType<typeof costLines>;
  selfKwh: number | null;
  exportKwh: number | null;
  year1Text: string | null;
  battery?: { mode: 'pv' | 'battery'; onMode: (mode: 'pv' | 'battery') => void; year1: number; payback: string | null; onSitePct: number } | null;
}) {
  const showingBattery = battery?.mode === 'battery';
  const self = selfKwh ?? view.balance?.selfConsumedKwh ?? null;
  const exported = exportKwh ?? view.balance?.exportedKwh ?? null;
  const share = self !== null && exported !== null ? splitShare(self, exported).selfPct : null;
  if (view.annualKwh === null && !year1Text && !lines.payback) return null;
  return (
    <div className="lss-pvf-strip" aria-label={text(copy, 'results.title')}>
      {battery ? (
        <Segment
          label={text(copy, 'costs.batteryBoth')}
          value={battery.mode}
          onChange={(id) => battery.onMode(id === 'battery' ? 'battery' : 'pv')}
          options={[{ id: 'pv', label: text(copy, 'costs.batteryOnly') }, { id: 'battery', label: text(copy, 'costs.batteryBoth') }]}
        />
      ) : null}
      <p><span>{text(copy, 'results.generation')}</span><strong>{view.annualKwh === null ? '—' : <CountUp value={view.annualKwh} format={(n) => `${formatNumber(n, 0)} kWh`} />}</strong></p>
      <p><span>{text(copy, 'costs.year1')}</span><strong>{year1Text ?? '—'}</strong></p>
      <p><span>{text(copy, 'costs.payback')}</span><strong>{showingBattery ? battery.payback ?? '—' : lines.payback ?? '—'}</strong></p>
      <p><span>{text(copy, 'results.usedOnSite')}</span><strong>{showingBattery ? `${formatNumber(battery.onSitePct, 0)}%` : share === null ? '—' : <CountUp value={share} format={(n) => `${formatNumber(n, 0)}%`} />}</strong></p>
    </div>
  );
}

function Charts({ copy, view, hideMonthly = false, importGbp = null, exportGbp = null, selfKwh = null, exportKwh = null, batteryKwh = 0, batteryHours = null }: { copy: CopyTree; view: ReturnType<typeof buildAssessment>; hideMonthly?: boolean; importGbp?: number | null; exportGbp?: number | null; selfKwh?: number | null; exportKwh?: number | null; batteryKwh?: number; batteryHours?: { summer: { charge: number[]; discharge: number[] }; winter: { charge: number[]; discharge: number[] } } | null }) {
  if (!view.balance) return null;
  const monthly: ChartRow[] = view.balance.monthlyGenerationKwh.map((generation, index) => ({
    label: list(copy, 'costs.months')[index] ?? MONTHS[index],
    generation,
    load: view.balance?.monthlyLoadKwh[index] ?? 0,
  }));
  const toDay = (series: { generation: number[]; load: number[] }): ChartRow[] => series.generation.map((generation, hour) => ({
    label: String(hour),
    generation,
    load: series.load[hour] ?? 0,
  }));
  const splitSelf = selfKwh ?? view.balance.selfConsumedKwh;
  const splitExport = exportKwh ?? view.balance.exportedKwh;
  const splitTotal = (splitSelf ?? 0) + (splitExport ?? 0);
  const exportShare = splitTotal > 0 ? (splitExport ?? 0) / splitTotal : null;
  return (
    <>
      {hideMonthly ? null : (
        <MonthlyChart title={text(copy, 'results.chartMonthly')} values={monthly.map((row) => row.generation)} labels={monthly.map((row) => row.label)} money={importGbp !== null && exportGbp !== null ? monthlyMoney(monthly, importGbp, exportGbp, exportShare) : null} copy={copy} />
      )}
      <DayChart title={text(copy, 'results.chartDay')} summary={text(copy, 'results.chartDaySummary')} summer={toDay(view.balance.summerDay)} winter={toDay(view.balance.winterDay)} copy={copy} battery={batteryHours} exportShare={exportShare} />
      <SplitDonut title={text(copy, 'results.chartSplit')} summary={`${text(copy, 'results.chartSplitSummary')} ${text(copy, 'results.year1Note')}`} selfKwh={splitSelf} exportKwh={splitExport} importGbp={importGbp} exportGbp={exportGbp} copy={copy} batteryKwh={batteryKwh} />
    </>
  );
}

function Figure({ label, detail, value, placeholder, note }: { label: string; detail: string; value: string | null; placeholder: string; note?: string }) {
  return (
    <figure className="lss-pvf-figure">
      <figcaption>{label} <Source label={label} detail={detail} /></figcaption>
      {value === null ? <p className="lss-pvf-placeholder">{placeholder}</p> : <strong>{value}</strong>}
      {note ? <p>{note}</p> : null}
    </figure>
  );
}

function Turnstile({ siteKey, label, onToken }: { siteKey: string; label: string; onToken: (token: string) => void }) {
  const node = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  useEffect(() => {
    let widgetId = '';
    let cancelled = false;
    const win = window as Window & {
      turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; remove: (id: string) => void };
    };
    const mount = () => {
      if (cancelled || !node.current || !win.turnstile || widgetId) return;
      widgetId = win.turnstile.render(node.current, {
        sitekey: siteKey,
        callback: (token: string) => onTokenRef.current(token),
      });
    };
    if (win.turnstile) {
      mount();
    } else {
      let script = document.querySelector<HTMLScriptElement>('script[data-lynx-turnstile]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.dataset.lynxTurnstile = '1';
        document.head.appendChild(script);
      }
      script.addEventListener('load', mount);
      const timer = window.setInterval(() => {
        if (win.turnstile) {
          window.clearInterval(timer);
          mount();
        }
      }, 200);
      return () => {
        cancelled = true;
        window.clearInterval(timer);
        script?.removeEventListener('load', mount);
        if (widgetId) win.turnstile?.remove(widgetId);
      };
    }
    return () => {
      cancelled = true;
      if (widgetId) win.turnstile?.remove(widgetId);
    };
  }, [siteKey]);
  return (
    <div className="lss-pvf-field">
      <p>{label}</p>
      <div ref={node} />
    </div>
  );
}

export function assumptionSentences(file: AssumptionsFile, copy: CopyTree): string[] {
  return assumptionLines(file).map((line: AssumptionLine) => {
    return text(copy, `results.assumptionLines.${line.id}`, {
      value: line.value === null ? '' : String(line.value),
      text: line.text ?? '',
      extra: line.extra === null || line.extra === undefined ? '' : String(line.extra),
    });
  }).filter((line) => line !== '' && !/[a-z]+\.[a-zA-Z]/.test(line));
}

async function refreshTiles(config: PublicConfig, apply: (tiles: TileConfig) => void) {
  const response = await apiFetch(config, 'config');
  if (!response.ok) return;
  const body = await response.json() as { tiles?: TileConfig };
  if (body.tiles) {
    config.tiles = body.tiles;
    apply(body.tiles);
  }
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function nudge(patch: (partial: Partial<ToolState>) => void, state: ToolState, dLat: number, dLon: number) {
  if (state.lat === null || state.lon === null) return;
  patch({ lat: state.lat + dLat, lon: state.lon + dLon, pinConfirmed: false });
}

function focusAnnualUse() {
  const node = document.getElementById('results-kwh');
  node?.scrollIntoView({ block: 'center' });
  if (node instanceof HTMLElement) node.focus();
}

function patchEnquiry(setState: (value: ToolState | ((current: ToolState) => ToolState)) => void, partial: Partial<EnquiryDraft>) {
  setState((current) => ({ ...current, enquiryTouched: true, enquiry: { ...current.enquiry, ...partial } }));
}

function patchLead(setState: (value: ToolState | ((current: ToolState) => ToolState)) => void, partial: Partial<ToolState['lead']>) {
  setState((current) => ({ ...current, lead: { ...current.lead, ...partial } }));
}

async function postYield(config: PublicConfig, copy: CopyTree, queries: YieldQuery[], state: ToolState, referenceOnly: boolean): Promise<Array<Record<string, unknown>>> {
  let next = queries;
  const response = await apiFetch(config, 'yield', { method: 'POST', body: JSON.stringify({ planes: next }) });
  if (!response.ok) {
    throw new ApiError(await readError(response, text(copy, 'errors.pvgis')), response.status);
  }
  const body = (await response.json()) as { planes: Array<Record<string, unknown>> };
  if (referenceOnly || state.sizing !== 'match') return body.planes;
  const load = annualLoad(state).kwh;
  const kMatch = Number(state.kMatch);
  const totalKwp = next.reduce((sum, query) => sum + query.peakpower, 0);
  const totalGen = body.planes.reduce((sum, plane) => sum + Number(plane.eY ?? 0), 0);
  if (!load || !kMatch || totalGen <= 0) return body.planes;
  const target = kwpForDemand(totalKwp, totalGen, load, kMatch);
  if (target >= totalKwp * 0.98) return body.planes;
  const factor = target / totalKwp;
  next = queries.map((query) => ({ ...query, peakpower: Math.round(query.peakpower * factor * 100) / 100 }));
  const second = await apiFetch(config, 'yield', { method: 'POST', body: JSON.stringify({ planes: next }) });
  if (!second.ok) {
    throw new ApiError(await readError(second, text(copy, 'errors.pvgis')), second.status);
  }
  const again = (await second.json()) as { planes: Array<Record<string, unknown>> };
  return again.planes;
}
