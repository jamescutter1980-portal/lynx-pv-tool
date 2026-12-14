import { useEffect, useRef, useState } from 'preact/hooks';
import { text, type CopyTree } from './i18n';
import { formatGbp, formatNumber } from './format';

export interface ChartRow {
  label: string;
  generation: number;
  load: number;
}

export const CHART_COLOURS = {
  generation: '#52D11E',
  generationDeep: '#3EAE16',
  self: '#2E8B12',
  demand: '#F7941D',
  axis: '#575756',
  grid: '#8D8D8E',
  label: '#3C3C3B',
  breakeven: '#3C3C3B',
  battery: '#0F766E',
};

export const DONUT_EXPORT_OPACITY = 0.35;

/** True only when the visitor has explicitly asked for reduced motion. */
export function prefersReducedMotion(): boolean {
  if (typeof matchMedia !== 'function') return false;
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

export function elementInView(rect: { top: number; left: number; bottom: number; right: number; width: number; height: number }, viewport = { width: window.innerWidth, height: window.innerHeight }): boolean {
  if (rect.width <= 0 || rect.height <= 0) return false;
  return rect.bottom > 0 && rect.right > 0 && rect.top < viewport.height && rect.left < viewport.width;
}

/** The plot is about half on screen, or its top has reached the upper part of a short viewport. */
export function plotShouldPlay(rect: { top: number; left: number; bottom: number; right: number; width: number; height: number }, viewport = { width: window.innerWidth, height: window.innerHeight }): boolean {
  if (rect.width <= 0 || rect.height <= 0 || viewport.height <= 0) return false;
  if (rect.right <= 0 || rect.left >= viewport.width || rect.bottom <= 0 || rect.top >= viewport.height) return false;
  const visible = Math.max(0, Math.min(rect.bottom, viewport.height) - Math.max(rect.top, 0));
  if (rect.height > viewport.height) return rect.top <= viewport.height * 0.7 && rect.bottom > 0;
  return visible / rect.height >= 0.5;
}

const MOTION_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Plays the entrance on elements that are already in the document, after the start state has painted. */
export function playChartMotion(root: ParentNode): Animation[] {
  const animations: Animation[] = [];
  const run = (node: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    const element = node as HTMLElement & { animate?: Element['animate'] };
    if (typeof element.animate !== 'function') return;
    animations.push(element.animate(keyframes, options));
  };
  root.querySelectorAll('.lss-pvf-bar-3d').forEach((node, index) => {
    const scale = (node as HTMLElement).dataset.scale || '1';
    run(node, [{ transform: 'scaleY(0)' }, { transform: `scaleY(${scale})` }], {
      duration: 680,
      delay: index * 40,
      easing: MOTION_EASE,
      fill: 'forwards',
    });
  });
  root.querySelectorAll('.lss-pvf-draw').forEach((node) => {
    run(node, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 800, easing: MOTION_EASE, fill: 'forwards' });
  });
  root.querySelectorAll('.lss-pvf-ring').forEach((node) => {
    const style = (node as HTMLElement).style;
    const self = Number(style.getPropertyValue('--self-len')) || 0;
    const rest = Number(style.getPropertyValue('--rest-len')) || 0;
    run(node, [{ strokeDasharray: `0 ${self + rest}` }, { strokeDasharray: `${self} ${rest}` }], { duration: 800, easing: MOTION_EASE, fill: 'forwards' });
  });
  root.querySelectorAll('.lss-pvf-line').forEach((node) => {
    run(node, [{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], { duration: 850, easing: MOTION_EASE, fill: 'forwards' });
  });
  root.querySelectorAll('.lss-pvf-area, .lss-pvf-fade').forEach((node) => {
    run(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 180, easing: MOTION_EASE, fill: 'forwards' });
  });
  root.querySelectorAll('.lss-pvf-mark').forEach((node) => {
    run(node, [{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'translateY(0px)' }], {
      duration: 450,
      delay: 700,
      easing: MOTION_EASE,
      fill: 'forwards',
    });
  });
  return animations;
}

export function motionMs(): number {
  return prefersReducedMotion() ? 0 : 700;
}

/** Front-face height. The 3D cap sits on top and does not change this proportion. */
export function barFrontHeight(value: number, max: number, plotH: number): number {
  if (!(max > 0) || value <= 0 || !(plotH > 0)) return 0;
  return (value / max) * plotH;
}

function useReveal() {
  const ref = useRef<any>(null);
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced);
  const [settled, setSettled] = useState(reduced);
  const [replaying, setReplaying] = useState(0);
  useEffect(() => {
    if (reduced) {
      setShown(true);
      setSettled(true);
      return;
    }
    const node = ref.current as HTMLElement | null;
    if (!node) {
      setShown(true);
      setSettled(true);
      return;
    }
    const plot = (node.querySelector('.lss-pvf-chart-stage, .lss-pvf-donut') as HTMLElement | null) ?? node;
    let revealed = false;
    let observer: IntersectionObserver | undefined;
    let settleTimer = 0;
    const finish = () => {
      const animations = playChartMotion(node);
      setShown(true);
      settleTimer = window.setTimeout(() => {
        animations.forEach((animation) => animation.cancel());
        setSettled(true);
      }, 1300);
    };
    const reveal = () => {
      if (revealed) return;
      revealed = true;
      observer?.disconnect();
      requestAnimationFrame(() => {
        requestAnimationFrame(finish);
      });
    };
    const ready = () => plotShouldPlay(plot.getBoundingClientRect());
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) reveal();
        else if (entries.some((entry) => plotShouldPlay(entry.boundingClientRect))) reveal();
      }, { threshold: [0, 0.5] });
      observer.observe(plot);
    }
    if (ready()) reveal();
    const onScroll = () => {
      if (ready()) reveal();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.clearTimeout(settleTimer);
    };
  }, [reduced, replaying]);
  const replay = () => {
    if (reduced) return;
    setShown(false);
    setSettled(false);
    setReplaying((value) => value + 1);
  };
  const className = [reduced ? '' : 'lss-pvf-motion', shown ? 'is-in' : '', settled ? 'is-settled' : ''].filter(Boolean).join(' ');
  return { ref, reduced, shown, className, replay };
}

function ReplayButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="lss-pvf-replay" aria-label="Replay chart animation" onClick={onClick}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M12 5.5a6.5 6.5 0 1 1-5.6 3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <path d="M5.2 4.2v4.6h4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  );
}

function useParallax(reduced: boolean) {
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const move = (event: PointerEvent) => {
    if (reduced || event.pointerType === 'touch' || window.matchMedia('(hover: none)').matches) return;
    const box = (event.currentTarget as Element).getBoundingClientRect();
    if (!box.width || !box.height) return;
    setShift({
      x: ((event.clientX - box.left) / box.width - 0.5) * 6,
      y: ((event.clientY - box.top) / box.height - 0.5) * 4,
    });
  };
  return { shift, move, leave: () => setShift({ x: 0, y: 0 }) };
}

/** Rounded axis ticks that cover the series, such as 0, 500, 1,000, 1,500, 2,000. */
export function niceTicks(max: number): number[] {
  if (!(max > 0)) return [0];
  const pow = 10 ** Math.floor(Math.log10(max));
  const bases = [1, 2, 2.5, 5];
  for (const scale of [pow / 10, pow, pow * 10]) {
    for (const base of bases) {
      const step = base * scale;
      if (!(step > 0)) continue;
      const top = Math.ceil((max * 1.001) / step) * step;
      const count = Math.round(top / step);
      if (count >= 3 && count <= 5) {
        return Array.from({ length: count + 1 }, (_, index) => Math.round(step * index * 1000) / 1000);
      }
    }
  }
  return [0, max];
}

export function moneyTicks(min: number, max: number): number[] {
  const span = Math.max(max - min, 1);
  const rough = span / 4;
  const pow = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  const bases = [1, 2, 2.5, 5, 10];
  let step = 10 * pow;
  for (const base of bases) {
    if (base * pow >= rough) {
      step = base * pow;
      break;
    }
  }
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step * 0.01; value += step) ticks.push(Math.round(value));
  if (min < 0 && max > 0 && !ticks.includes(0)) ticks.push(0);
  return [...new Set(ticks)].sort((a, b) => a - b);
}

export function compactGbp(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) {
    const thousands = abs / 1000;
    const digits = thousands >= 10 || Math.abs(thousands - Math.round(thousands)) < 0.05 ? 0 : 1;
    return `${sign}£${formatNumber(thousands, digits)}k`;
  }
  return `${sign}£${formatNumber(abs, 0)}`;
}

function sharedSplit(generation: number, exportShare: number): { self: number; exported: number } {
  const share = Math.min(1, Math.max(0, exportShare));
  const exported = generation * share;
  return { self: generation - exported, exported };
}

/** Monthly £ from the fixed export share when one is passed, otherwise from generation overlapping use. */
export function monthlyMoney(rows: ChartRow[], importGbp: number, exportGbp: number, exportShare?: number | null): number[] {
  return rows.map((row) => {
    const parts = exportShare === null || exportShare === undefined
      ? { self: Math.min(row.generation, row.load), exported: Math.max(row.generation - row.load, 0) }
      : sharedSplit(row.generation, exportShare);
    return parts.self * importGbp + parts.exported * exportGbp;
  });
}

export function dayBands(rows: ChartRow[], exportShare?: number | null): Array<{ self: number; exported: number; use: number; generation: number }> {
  return rows.map((row) => {
    const parts = exportShare === null || exportShare === undefined
      ? { self: Math.min(row.generation, row.load), exported: Math.max(row.generation - row.load, 0) }
      : sharedSplit(row.generation, exportShare);
    return {
      generation: row.generation,
      use: row.load,
      self: parts.self,
      exported: parts.exported,
    };
  });
}

export function splitShare(selfKwh: number, exportKwh: number): { selfPct: number; exportPct: number } {
  const total = selfKwh + exportKwh;
  if (total <= 0) return { selfPct: 0, exportPct: 0 };
  return { selfPct: (selfKwh / total) * 100, exportPct: (exportKwh / total) * 100 };
}

/**
 * Year-1 saving is self-consumed kWh at the import rate plus exported kWh at the export rate.
 * Rounded pounds are adjusted so the two parts add up to the rounded total.
 */
export function year1Parts(selfKwh: number, exportKwh: number, importGbp: number, exportGbp: number): {
  selfPounds: number;
  exportPounds: number;
  total: number;
  selfRounded: number;
  exportRounded: number;
  totalRounded: number;
} {
  const selfPounds = selfKwh * importGbp;
  const exportPounds = exportKwh * exportGbp;
  const total = selfPounds + exportPounds;
  const totalRounded = Math.round(total);
  const selfRounded = Math.round(selfPounds);
  return { selfPounds, exportPounds, total, selfRounded, exportRounded: totalRounded - selfRounded, totalRounded };
}

export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduced = prefersReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 700);
      setShown(value * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <>{format(shown)}</>;
}

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(typeof window !== 'undefined' && window.innerWidth <= 420);
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth <= 420);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return narrow;
}

function topBar(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, Math.max(height, 0));
  const bottom = y + height;
  return `M ${x} ${bottom} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + width - r} ${y} Q ${x + width} ${y} ${x + width} ${y + r} L ${x + width} ${bottom} Z`;
}

function extrudedBar(x: number, baseline: number, width: number, height: number) {
  const depth = 6;
  const lift = 4;
  const top = baseline - height;
  const front = topBar(x, top, width, Math.max(height, 0), Math.min(6, width / 2, Math.max(height, 0)));
  const side = `M ${x + width} ${top} L ${x + width + depth} ${top - lift} L ${x + width + depth} ${baseline - lift} L ${x + width} ${baseline} Z`;
  const cap = `M ${x} ${top} L ${x + width} ${top} L ${x + width + depth} ${top - lift} L ${x + depth} ${top - lift} Z`;
  return { front, side, cap };
}

export function Segment({ label, options, value, onChange }: { label: string; options: Array<{ id: string; label: string }>; value: string; onChange: (id: string) => void }) {
  return (
    <div className="lss-pvf-segment" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} type="button" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>{option.label}</button>
      ))}
    </div>
  );
}

function Legend({ items, hidden, onToggle }: { items: Array<{ id: string; label: string; colour: string; opacity?: number }>; hidden: Record<string, boolean>; onToggle: (id: string) => void }) {
  return (
    <div className="lss-pvf-legend" role="group">
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={!hidden[item.id]} className={hidden[item.id] ? 'is-off' : ''} onClick={() => onToggle(item.id)}>
          <span className="lss-pvf-swatch" style={{ background: item.colour, opacity: item.opacity ?? 1 }} />
          {item.label}
        </button>
      ))}
    </div>
  );
}

function Readout({ text: value }: { text: string }) {
  return <p className="lss-pvf-readout" aria-live="polite">{value || '\u00a0'}</p>;
}

export function MonthlyChart({
  title,
  values,
  labels,
  load,
  money,
  copy,
}: {
  title: string;
  values: number[];
  labels: string[];
  load?: number[];
  money?: number[] | null;
  copy?: CopyTree;
}) {
  const reveal = useReveal();
  const parallax = useParallax(reveal.reduced);
  const [unit, setUnit] = useState<'kwh' | 'gbp'>('kwh');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [readout, setReadout] = useState('');
  const narrow = useNarrow();
  const series = unit === 'gbp' && money ? money : values;
  const ticks = niceTicks(Math.max(...series, ...(hidden.use || !load || unit !== 'kwh' ? [0] : load), 1));
  const max = ticks[ticks.length - 1] || 1;
  const width = 640;
  const height = 280;
  const left = 64;
  const plotW = width - left - 16;
  const plotTop = 28;
  const plotH = 188;
  const slot = plotW / Math.max(series.length, 1);
  const yFor = (value: number) => plotTop + plotH - (value / max) * plotH;
  const unitLabel = unit === 'gbp' ? '£' : 'kWh';
  const peak = series.reduce((best, value, index) => (value > series[best] ? index : best), 0);
  const describe = (index: number) => {
    const generated = `${labels[index]}: ${formatNumber(series[index] ?? 0, 0)} ${unitLabel} ${unit === 'gbp' ? 'saving' : 'generated'}`;
    if (load && unit === 'kwh' && !hidden.use) return `${generated}, ${formatNumber(load[index] ?? 0, 0)} kWh used`;
    return generated;
  };
  return (
    <section ref={reveal.ref} className={`lss-pvf-chart ${reveal.className}`} aria-label={title} onPointerMove={parallax.move} onPointerLeave={parallax.leave}>
      <div className="lss-pvf-chart-head">
        <h3>{title}</h3>
        {reveal.reduced ? null : <ReplayButton onClick={reveal.replay} />}
      </div>
      <p className="lss-pvf-intro">{copy ? text(copy, 'results.chartMonthlyIntro') : 'Generation each month, with electricity use.'}</p>
      <div className="lss-pvf-chart-tools">
        {money ? (
          <Segment
            label="Units"
            value={unit}
            onChange={(id) => setUnit(id === 'gbp' ? 'gbp' : 'kwh')}
            options={[{ id: 'kwh', label: 'kWh' }, { id: 'gbp', label: '£ saving' }]}
          />
        ) : null}
        {load ? (
          <Legend
            items={[
              { id: 'gen', label: copy ? text(copy, 'results.generationSeries') : 'Generation', colour: CHART_COLOURS.generation },
              { id: 'use', label: copy ? text(copy, 'results.loadSeries') : 'Electricity use', colour: CHART_COLOURS.demand },
            ]}
            hidden={hidden}
            onToggle={(id) => setHidden((current) => ({ ...current, [id]: !current[id] }))}
          />
        ) : null}
      </div>
      <Readout text={readout} />
      <div className="lss-pvf-chart-stage">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} font-size={narrow ? 22 : 12}>
          <defs>
            <linearGradient id="lss-bar" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stop-color={CHART_COLOURS.generationDeep} />
              <stop offset="100%" stop-color={CHART_COLOURS.generation} />
            </linearGradient>
            <filter id="lss-ground" x="-20%" y="-20%" width="140%" height="160%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#3C3C3B" flood-opacity="0.2" />
            </filter>
          </defs>
          <rect x={left} y={plotTop} width={plotW} height={plotH} fill={CHART_COLOURS.generation} opacity="0.045" transform={`translate(${parallax.shift.x} ${parallax.shift.y})`} />
          <text x={left} y="16" fill={CHART_COLOURS.axis}>{unitLabel}</text>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} y1={yFor(tick)} x2={left + plotW} y2={yFor(tick)} stroke={CHART_COLOURS.grid} stroke-opacity="0.3" stroke-width="1" />
              <text x={left - 8} y={yFor(tick) + 4} text-anchor="end" fill={CHART_COLOURS.axis}>{formatNumber(tick, 0)}</text>
            </g>
          ))}
          {!hidden.gen ? series.map((value, index) => {
            const barW = slot * 0.62;
            const x = left + index * slot + (slot - barW) / 2;
            const baseline = plotTop + plotH;
            const scale = value / max;
            const y = yFor(value);
            const faces = extrudedBar(x, baseline, barW, plotH);
            const short = narrow ? (labels[index] ?? '').slice(0, 1) : labels[index];
            return (
              <g key={labels[index] ?? index}>
                <g className="lss-pvf-bar-3d" data-scale={scale} style={{ '--bar-scale': String(scale), '--i': String(index) }}>
                  <path d={faces.side} fill="#1E8C0E" />
                  <path d={faces.cap} fill="#C8F7B0" />
                  <path
                    d={faces.front}
                    className="lss-pvf-bar"
                    fill="url(#lss-bar)"
                    filter="url(#lss-ground)"
                    tabIndex={0}
                    role="button"
                    aria-label={describe(index)}
                    onPointerEnter={() => setReadout(describe(index))}
                    onClick={() => setReadout(describe(index))}
                    onFocus={() => setReadout(describe(index))}
                  />
                </g>
                <text x={x + barW / 2} y={baseline + 18} text-anchor="middle" fill={CHART_COLOURS.axis}>{short}</text>
                {index === peak ? (
                  <text x={x + barW / 2} y={Math.max(y - 12, 26)} text-anchor="middle" fill={CHART_COLOURS.label}>{labels[index]}</text>
                ) : null}
              </g>
            );
          }) : null}
          {load && !hidden.use && unit === 'kwh' ? (
            <polyline
              className="lss-pvf-fade"
              fill="none"
              stroke={CHART_COLOURS.demand}
              stroke-width="2.5"
              points={load.map((value, index) => `${left + index * slot + slot / 2},${yFor(value)}`).join(' ')}
            />
          ) : null}
        </svg>
      </div>
      <p className="lss-pvf-note">{copy ? text(copy, 'results.chartMonthlySummary') : ''}</p>
      <details>
        <summary>{copy ? text(copy, 'results.showTable') : 'Show as table'}</summary>
        <table>
          <caption>{title}</caption>
          <tbody>
            {labels.map((label, index) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{formatNumber(series[index] ?? 0, 0)} {unitLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function DayChart({
  title,
  summary,
  summer,
  winter,
  copy,
  battery = null,
  exportShare = null,
}: {
  title: string;
  summary: string;
  summer: ChartRow[];
  winter: ChartRow[];
  copy: CopyTree;
  battery?: { summer: { charge: number[]; discharge: number[] }; winter: { charge: number[]; discharge: number[] } } | null;
  exportShare?: number | null;
}) {
  const reveal = useReveal();
  const parallax = useParallax(reveal.reduced);
  const narrow = useNarrow();
  const [season, setSeason] = useState<'summer' | 'winter'>('summer');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [readout, setReadout] = useState('');
  const rows = season === 'summer' ? summer : winter;
  const fixed = exportShare !== null && exportShare !== undefined;
  const bands = dayBands(rows, exportShare);
  const ticks = niceTicks(Math.max(1, ...dayBands(summer, exportShare).map((band) => Math.max(band.generation, band.self, band.exported)), ...dayBands(winter, exportShare).map((band) => Math.max(band.generation, band.self, band.exported))));
  const max = ticks[ticks.length - 1] || 1;
  const width = 640;
  const height = 280;
  const left = 52;
  const plotW = width - left - 16;
  const plotTop = 16;
  const plotH = 190;
  const xFor = (hour: number) => left + (hour / 24) * plotW;
  const yFor = (value: number) => plotTop + plotH - (value / max) * plotH;
  const hours = [0, 6, 12, 18, 24];
  return (
    <section ref={reveal.ref} className={`lss-pvf-chart ${reveal.className}`} aria-label={title} onPointerMove={parallax.move} onPointerLeave={parallax.leave}>
      <div className="lss-pvf-chart-head">
        <h3>{title}</h3>
        {reveal.reduced ? null : <ReplayButton onClick={reveal.replay} />}
      </div>
      <p className="lss-pvf-intro">{text(copy, 'results.chartDayIntro')}</p>
      <div className="lss-pvf-chart-tools">
        <Segment
          label="Month"
          value={season}
          onChange={(id) => setSeason(id === 'winter' ? 'winter' : 'summer')}
          options={[{ id: 'summer', label: text(copy, 'results.summer') }, { id: 'winter', label: text(copy, 'results.winter') }]}
        />
        <Legend
          items={[
            { id: 'self', label: text(copy, 'results.selfSeries'), colour: CHART_COLOURS.self },
            { id: 'export', label: text(copy, 'results.exportSeries'), colour: CHART_COLOURS.generation, opacity: DONUT_EXPORT_OPACITY },
            ...(fixed ? [] : [{ id: 'use', label: text(copy, 'results.loadSeries'), colour: CHART_COLOURS.demand }]),
            ...(battery ? [
              { id: 'charge', label: text(copy, 'costs.batteryCharge'), colour: CHART_COLOURS.battery },
              { id: 'discharge', label: text(copy, 'costs.batteryDischarge'), colour: CHART_COLOURS.battery, opacity: 0.45 },
            ] : []),
          ]}
          hidden={hidden}
          onToggle={(id) => setHidden((current) => ({ ...current, [id]: !current[id] }))}
        />
      </div>
      <Readout text={readout} />
      <div className="lss-pvf-chart-stage">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. ${summary}`} font-size={narrow ? 22 : 12}>
          <defs>
            <filter id="lss-line-shade" x="-5%" y="-20%" width="110%" height="150%">
              <feDropShadow dx="0" dy="2" stdDeviation="1.2" flood-color="#1B5E0C" flood-opacity="0.28" />
            </filter>
          </defs>
          <rect x={left} y={plotTop} width={plotW} height={plotH} fill={CHART_COLOURS.generation} opacity="0.04" transform={`translate(${parallax.shift.x} ${parallax.shift.y})`} />
          <text x={left + 4} y={plotTop - 2} fill={CHART_COLOURS.axis}>kW</text>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} y1={yFor(tick)} x2={left + plotW} y2={yFor(tick)} stroke={CHART_COLOURS.grid} stroke-opacity="0.3" stroke-width="1" />
              <text x={left - 8} y={yFor(tick) + 4} text-anchor="end" fill={CHART_COLOURS.axis}>{formatNumber(tick, tick >= 10 ? 0 : 1)}</text>
            </g>
          ))}
          {(['summer', 'winter'] as const).map((name) => {
            const set = dayBands(name === 'summer' ? summer : winter, exportShare);
            const shape = (pick: (band: (typeof set)[number]) => number) => {
              const edge = set.map((band, index) => `${index === 0 ? 'M' : 'L'} ${xFor(index)} ${yFor(pick(band))}`).join(' ');
              return `${edge} L ${xFor(Math.max(set.length - 1, 0))} ${yFor(0)} L ${xFor(0)} ${yFor(0)} Z`;
            };
            const stroke = (pick: (band: (typeof set)[number]) => number) => set.map((band, index) => `${index === 0 ? 'M' : 'L'} ${xFor(index)} ${yFor(pick(band))}`).join(' ');
            return (
              <g key={name} className="lss-pvf-draw" opacity={season === name ? 1 : 0} pointer-events={season === name ? 'auto' : 'none'}>
                {!hidden.export ? <path d={shape((band) => band.generation)} fill={CHART_COLOURS.generation} fill-opacity={DONUT_EXPORT_OPACITY} /> : null}
                {!hidden.self ? <path d={shape((band) => band.self)} fill={CHART_COLOURS.self} /> : null}
                {battery && !hidden.charge ? (name === 'summer' ? battery.summer : battery.winter).charge.map((value, index) => (
                  value > 0 ? <rect key={`c-${index}`} x={xFor(index)} y={yFor(set[index].generation)} width={plotW / 24} height={Math.max(0, yFor(set[index].generation - value) - yFor(set[index].generation))} fill={CHART_COLOURS.battery} opacity="0.85" /> : null
                )) : null}
                {battery && !hidden.discharge ? (name === 'summer' ? battery.summer : battery.winter).discharge.map((value, index) => (
                  value > 0 ? <rect key={`d-${index}`} x={xFor(index)} y={yFor(Math.min(set[index].generation + value, set[index].use))} width={plotW / 24} height={Math.max(0, yFor(set[index].generation) - yFor(Math.min(set[index].generation + value, set[index].use)))} fill={CHART_COLOURS.battery} opacity="0.4" /> : null
                )) : null}
                {!fixed && !hidden.use ? <path d={stroke((band) => band.use)} fill="none" stroke={CHART_COLOURS.demand} stroke-width="2.5" filter="url(#lss-line-shade)" /> : null}
              </g>
            );
          })}
          {bands.map((band, index) => {
            const hour = `${String(index).padStart(2, '0')}:00`;
            const detail = fixed
              ? `${hour}: ${formatNumber(band.generation, 1)} kW generated, ${formatNumber(band.self, 1)} kW used on site, ${formatNumber(band.exported, 1)} kW exported`
              : `${hour}: ${formatNumber(band.generation, 1)} kW generated, ${formatNumber(band.use, 1)} kW used`;
            return (
              <rect
                key={hour}
                x={xFor(index)}
                y={plotTop}
                width={plotW / 24}
                height={plotH}
                fill="transparent"
                tabIndex={0}
                role="button"
                aria-label={detail}
                onPointerEnter={() => setReadout(detail)}
                onClick={() => setReadout(detail)}
                onFocus={() => setReadout(detail)}
              />
            );
          })}
          {hours.map((hour) => (
            <text key={hour} x={xFor(hour)} y={plotTop + plotH + 18} text-anchor="middle" fill={CHART_COLOURS.axis}>{`${String(hour).padStart(2, '0')}:00`}</text>
          ))}
        </svg>
      </div>
      <p className="lss-pvf-note">{summary}</p>
      <details>
        <summary>{text(copy, 'results.showTable')}</summary>
        <table>
          <caption>{title}</caption>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{`${row.label.padStart(2, '0')}:00`}</th>
                <td>{formatNumber(row.generation, 1)} kW</td>
                <td>{formatNumber(row.load, 1)} kW</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function SplitDonut({
  title,
  summary,
  selfKwh,
  exportKwh,
  importGbp,
  exportGbp,
  copy,
  batteryKwh = 0,
}: {
  title: string;
  summary: string;
  selfKwh: number;
  exportKwh: number;
  importGbp: number | null;
  exportGbp: number | null;
  copy: CopyTree;
  batteryKwh?: number;
}) {
  const reveal = useReveal();
  const stored = Math.max(0, batteryKwh);
  const total = selfKwh + stored + exportKwh;
  const share = splitShare(selfKwh + stored, exportKwh);
  const parts = importGbp !== null && exportGbp !== null ? year1Parts(selfKwh + stored, exportKwh, importGbp, exportGbp) : null;
  const r = 72;
  const c = 2 * Math.PI * r;
  const selfLen = total > 0 ? (selfKwh / total) * c : 0;
  const batteryLen = total > 0 ? (stored / total) * c : 0;
  return (
    <section ref={reveal.ref} className={`lss-pvf-chart ${reveal.className}`} aria-label={title}>
      <div className="lss-pvf-chart-head">
        <h3>{title}</h3>
        {reveal.reduced ? null : <ReplayButton onClick={reveal.replay} />}
      </div>
      <p className="lss-pvf-intro">{text(copy, 'results.chartSplitIntro')}</p>
      <div className="lss-pvf-legend" role="group" aria-label={title}>
        <span><span className="lss-pvf-swatch" style={{ background: CHART_COLOURS.self }} />{text(copy, 'results.selfSeries')}</span>
        {stored > 0 ? <span><span className="lss-pvf-swatch" style={{ background: CHART_COLOURS.battery }} />{text(copy, 'costs.batteryVia')}</span> : null}
        <span><span className="lss-pvf-swatch" style={{ background: CHART_COLOURS.generation, opacity: DONUT_EXPORT_OPACITY }} />{text(copy, 'results.exportSeries')}</span>
      </div>
      <div className="lss-pvf-donut">
        <svg viewBox="0 0 200 200" role="img" aria-label={`${title}. ${formatNumber(share.selfPct, 0)} percent used on site.`}>
          <defs>
            <radialGradient id="lss-self-bevel" cx="38%" cy="32%" r="70%">
              <stop offset="0%" stop-color="#6FDB45" />
              <stop offset="46%" stop-color={CHART_COLOURS.self} />
              <stop offset="100%" stop-color="#1B640C" />
            </radialGradient>
            <filter id="lss-ring-shadow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="5" stdDeviation="3" flood-color="#3C3C3B" flood-opacity="0.22" />
            </filter>
          </defs>
          <circle cx="100" cy="108" r={r} fill="none" stroke="#3C3C3B" stroke-opacity="0.12" stroke-width="26" />
          <g filter="url(#lss-ring-shadow)">
            <circle cx="100" cy="100" r={r} fill="none" stroke={CHART_COLOURS.generation} stroke-opacity={DONUT_EXPORT_OPACITY} stroke-width="24" />
            <circle cx="100" cy="100" r={r - 5} fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="3" />
            {stored > 0 ? (
              <circle
                className="lss-pvf-ring"
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke={CHART_COLOURS.battery}
                stroke-width="24"
                stroke-linecap="butt"
                transform="rotate(-90 100 100)"
                stroke-dashoffset={-selfLen}
                style={{ '--self-len': String(batteryLen), '--rest-len': String(Math.max(c - batteryLen, 0)) }}
              />
            ) : null}
            <circle
              className="lss-pvf-ring"
              cx="100"
              cy="100"
              r={r}
              fill="none"
              stroke="url(#lss-self-bevel)"
              stroke-width="24"
              stroke-linecap="butt"
              transform="rotate(-90 100 100)"
              style={{ '--self-len': String(selfLen), '--rest-len': String(Math.max(c - selfLen, 0)) }}
            />
          </g>
          <text x="100" y="96" text-anchor="middle" fill={CHART_COLOURS.label} font-size="28" font-weight="700">{formatNumber(share.selfPct, 0)}%</text>
          <text x="100" y="118" text-anchor="middle" fill={CHART_COLOURS.axis}>{text(copy, 'results.usedOnSite')}</text>
        </svg>
        <ul>
          <li>{text(copy, 'results.selfSeries')}: {formatNumber(selfKwh, 0)} kWh{importGbp !== null ? `, ${formatGbp(selfKwh * importGbp)}` : ''}</li>
          {stored > 0 ? <li>{text(copy, 'costs.batteryVia')}: {formatNumber(stored, 0)} kWh{importGbp !== null ? `, ${formatGbp(stored * importGbp)}` : ''}</li> : null}
          <li>{text(copy, 'results.exportSeries')}: {formatNumber(exportKwh, 0)} kWh{exportGbp !== null ? `, ${formatGbp(exportKwh * exportGbp)}` : ''}</li>
        </ul>
      </div>
      <p className="lss-pvf-note">{summary}</p>
      <details>
        <summary>{text(copy, 'results.showTable')}</summary>
        <table>
          <caption>{title}</caption>
          <tbody>
            <tr><th scope="row">{text(copy, 'results.selfSeries')}</th><td>{formatNumber(selfKwh, 0)} kWh{importGbp !== null ? `, ${formatGbp(selfKwh * importGbp)}` : ''}</td></tr>
            {stored > 0 ? <tr><th scope="row">{text(copy, 'costs.batteryVia')}</th><td>{formatNumber(stored, 0)} kWh{importGbp !== null ? `, ${formatGbp(stored * importGbp)}` : ''}</td></tr> : null}
            <tr><th scope="row">{text(copy, 'results.exportSeries')}</th><td>{formatNumber(exportKwh, 0)} kWh{exportGbp !== null ? `, ${formatGbp(exportKwh * exportGbp)}` : ''}</td></tr>
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function CashflowChart({ points, breakeven, breakevenLabel, compare = null, compareLabel = '' }: { points: Array<{ year: number; cumulative: number }>; breakeven: number | null; breakevenLabel: string; compare?: Array<{ year: number; cumulative: number }> | null; compareLabel?: string }) {
  const reveal = useReveal();
  const narrow = useNarrow();
  const [readout, setReadout] = useState('');
  const width = 640;
  const height = 300;
  const left = 72;
  const plotW = width - left - 16;
  const plotTop = 36;
  const plotH = 190;
  const values = [...points.map((point) => point.cumulative), ...(compare ?? []).map((point) => point.cumulative)];
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 0);
  const ticks = moneyTicks(min, max);
  const axisMin = ticks[0] ?? min;
  const axisMax = ticks[ticks.length - 1] ?? max;
  const span = Math.max(axisMax - axisMin, 1);
  const last = Math.max(points[points.length - 1]?.year ?? 1, 1);
  const xFor = (year: number) => left + (year / last) * plotW;
  const yFor = (value: number) => plotTop + ((axisMax - value) / span) * plotH;
  const zero = yFor(0);
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xFor(point.year)} ${yFor(point.cumulative)}`).join(' ');
  const end = points[points.length - 1];
  const positive = closedArea(points, xFor, yFor, zero, 'above');
  const negative = closedArea(points, xFor, yFor, zero, 'below');
  return (
    <div ref={reveal.ref} className={`lss-pvf-chart-stage ${reveal.className}`}>
      {reveal.reduced ? null : <ReplayButton onClick={reveal.replay} />}
      <Readout text={readout} />
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cumulative cash flow" font-size={narrow ? 22 : 12}>
        <defs>
          <linearGradient id="lss-cash" x1="0" y1={yFor(axisMax)} x2="0" y2={zero} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color={CHART_COLOURS.generation} stop-opacity="1" />
            <stop offset="100%" stop-color={CHART_COLOURS.generation} stop-opacity="0.1" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} y1={yFor(tick)} x2={left + plotW} y2={yFor(tick)} stroke={CHART_COLOURS.grid} stroke-opacity="0.3" stroke-width="1" />
            <text x={left - 8} y={yFor(tick) + 4} text-anchor="end" fill={CHART_COLOURS.axis}>{compactGbp(tick)}</text>
          </g>
        ))}
        {positive ? <path className="lss-pvf-area" d={positive} fill="url(#lss-cash)" /> : null}
        {negative ? <path className="lss-pvf-area" d={negative} fill={CHART_COLOURS.grid} fill-opacity="0.15" /> : null}
        <path className="lss-pvf-line" d={line} pathLength="1" fill="none" stroke={CHART_COLOURS.generationDeep} stroke-width="2.5" stroke-dasharray="1" />
        {compare && compare.length > 1 ? (
          <path
            className="lss-pvf-line"
            d={compare.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xFor(point.year)} ${yFor(point.cumulative)}`).join(' ')}
            pathLength="1"
            fill="none"
            stroke={CHART_COLOURS.battery}
            stroke-width="2.5"
            stroke-dasharray="1"
          />
        ) : null}
        {points.filter((point) => point.year % 5 === 0).map((point) => (
          <text key={point.year} x={xFor(point.year)} y={plotTop + plotH + 18} text-anchor="middle" fill={CHART_COLOURS.axis}>{point.year}</text>
        ))}
        <text x={left + plotW} y={plotTop + plotH + 36} text-anchor="end" fill={CHART_COLOURS.axis}>Years</text>
        {end ? <text x={Math.max(xFor(end.year) - 8, left + 80)} y={yFor(end.cumulative) - 10} text-anchor="end" fill={CHART_COLOURS.label}>{compactGbp(end.cumulative)} at year {end.year}</text> : null}
        {compare && compare.length > 1 ? <text x={left + 8} y={plotTop + 14} fill={CHART_COLOURS.battery}>{compareLabel}</text> : null}
        {breakeven !== null ? (
          <g className="lss-pvf-mark">
            <line x1={xFor(breakeven)} y1={plotTop} x2={xFor(breakeven)} y2={plotTop + plotH} stroke={CHART_COLOURS.breakeven} stroke-width="1.5" stroke-dasharray="5 4" />
            <text x={Math.min(xFor(breakeven) + 8, width - 150)} y={plotTop + 14} fill={CHART_COLOURS.label}>{breakevenLabel}</text>
          </g>
        ) : null}
        {points.map((point) => (
          <circle
            key={point.year}
            cx={xFor(point.year)}
            cy={yFor(point.cumulative)}
            r="8"
            fill="transparent"
            tabIndex={0}
            role="button"
            aria-label={`Year ${point.year} ${formatGbp(point.cumulative)}`}
            onPointerEnter={() => setReadout(`Year ${point.year}: ${formatGbp(point.cumulative)}`)}
            onClick={() => setReadout(`Year ${point.year}: ${formatGbp(point.cumulative)}`)}
            onFocus={() => setReadout(`Year ${point.year}: ${formatGbp(point.cumulative)}`)}
          />
        ))}
      </svg>
    </div>
  );
}

function closedArea(
  points: Array<{ year: number; cumulative: number }>,
  xFor: (year: number) => number,
  yFor: (value: number) => number,
  zero: number,
  side: 'above' | 'below',
): string {
  const samples: Array<{ year: number; value: number }> = [];
  points.forEach((point, index) => {
    if (index > 0) {
      const previous = points[index - 1];
      if ((previous.cumulative >= 0) !== (point.cumulative >= 0) && previous.cumulative !== point.cumulative) {
        const t = previous.cumulative / (previous.cumulative - point.cumulative);
        samples.push({ year: previous.year + (point.year - previous.year) * t, value: 0 });
      }
    }
    samples.push({ year: point.year, value: point.cumulative });
  });
  const wanted = (value: number) => (side === 'above' ? value >= 0 : value <= 0);
  let path = '';
  let run: Array<{ year: number; value: number }> = [];
  const flush = () => {
    if (run.length < 2) {
      run = [];
      return;
    }
    const forward = run.map((sample, index) => `${index === 0 ? 'M' : 'L'} ${xFor(sample.year)} ${yFor(sample.value)}`).join(' ');
    path += `${forward} L ${xFor(run[run.length - 1].year)} ${zero} L ${xFor(run[0].year)} ${zero} Z `;
    run = [];
  };
  samples.forEach((sample) => {
    if (wanted(sample.value) || sample.value === 0) run.push(sample);
    else flush();
  });
  flush();
  return path.trim();
}

export function ChartBlock({
  title,
  summary,
  rows,
  copy,
  mode,
}: {
  title: string;
  summary: string;
  rows: ChartRow[];
  copy: CopyTree;
  mode: 'monthly' | 'day' | 'split';
}) {
  if (mode === 'split') {
    return <SplitDonut title={title} summary={summary} selfKwh={rows[0]?.load ?? 0} exportKwh={rows[0]?.generation ?? 0} importGbp={null} exportGbp={null} copy={copy} />;
  }
  if (mode === 'day') {
    return <DayChart title={title} summary={summary} summer={rows} winter={rows} copy={copy} />;
  }
  return <MonthlyChart title={title} values={rows.map((row) => row.generation)} labels={rows.map((row) => row.label)} load={rows.map((row) => row.load)} copy={copy} />;
}
