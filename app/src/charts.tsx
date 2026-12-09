import { useEffect, useState } from 'preact/hooks';
import { text, type CopyTree } from './i18n';
import { formatGbp, formatNumber } from './format';

export interface ChartRow {
  label: string;
  generation: number;
  load: number;
}

export const CHART_COLOURS = {
  generation: '#52D11E',
  deep: '#1B7A0E',
  light: '#C6F7AE',
  demand: '#F7941D',
  axis: '#575756',
  grid: '#8D8D8E',
  label: '#3C3C3B',
};

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Monthly £ from the existing generation and use series. Not a new tariff. */
export function monthlyMoney(rows: ChartRow[], importGbp: number, exportGbp: number): number[] {
  return rows.map((row) => {
    const self = Math.min(row.generation, row.load);
    const exported = Math.max(row.generation - row.load, 0);
    return self * importGbp + exported * exportGbp;
  });
}

export function dayBands(rows: ChartRow[]): Array<{ self: number; exported: number; use: number; generation: number }> {
  return rows.map((row) => ({
    generation: row.generation,
    use: row.load,
    self: Math.min(row.generation, row.load),
    exported: Math.max(row.generation - row.load, 0),
  }));
}

export function splitShare(selfKwh: number, exportKwh: number): { selfPct: number; exportPct: number } {
  const total = selfKwh + exportKwh;
  if (total <= 0) return { selfPct: 0, exportPct: 0 };
  return { selfPct: (selfKwh / total) * 100, exportPct: (exportKwh / total) * 100 };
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
      const eased = 1 - (1 - t) ** 3;
      setShown(value * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <>{format(shown)}</>;
}

function Tip({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return (
    <div className="lss-pvf-tip" style={{ left: `${x}px`, top: `${y}px` }} role="status">
      {lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}

function Legend({ items, hidden, onToggle }: { items: Array<{ id: string; label: string; colour: string }>; hidden: Record<string, boolean>; onToggle: (id: string) => void }) {
  return (
    <div className="lss-pvf-legend" role="group">
      {items.map((item) => (
        <button key={item.id} type="button" aria-pressed={!hidden[item.id]} className={hidden[item.id] ? 'is-off' : ''} onClick={() => onToggle(item.id)}>
          <span className="lss-pvf-swatch" style={{ background: item.colour }} />
          {item.label}
        </button>
      ))}
    </div>
  );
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
  const [unit, setUnit] = useState<'kwh' | 'gbp'>('kwh');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const reduced = prefersReducedMotion();
  const series = unit === 'gbp' && money ? money : values;
  const max = Math.max(...series, ...(hidden.use || !load ? [0] : load), 1);
  const width = 640;
  const height = 280;
  const left = 56;
  const plotW = width - left - 16;
  const plotTop = 24;
  const plotH = 190;
  const slot = plotW / Math.max(series.length, 1);
  const yFor = (value: number) => plotTop + plotH - (value / max) * plotH;
  const show = (index: number, clientX: number, clientY: number, box: DOMRect) => {
    const lines = [`${labels[index]}: ${formatNumber(series[index] ?? 0, unit === 'gbp' ? 0 : 0)} ${unit === 'gbp' ? '£' : 'kWh'}`];
    if (load && !hidden.use) lines.push(`Use: ${formatNumber(load[index] ?? 0, 0)} kWh`);
    setTip({ x: clientX - box.left, y: clientY - box.top - 48, lines });
  };
  return (
    <section className="lss-pvf-chart">
      <h3>{title}</h3>
      <div className="lss-pvf-chart-tools">
        {money ? (
          <div className="lss-pvf-legend" role="group" aria-label="Units">
            <button type="button" aria-pressed={unit === 'kwh'} onClick={() => setUnit('kwh')}>kWh</button>
            <button type="button" aria-pressed={unit === 'gbp'} onClick={() => setUnit('gbp')}>£ saving</button>
          </div>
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
      <div className="lss-pvf-chart-stage" onPointerLeave={() => setTip(null)}>
        {tip ? <Tip x={tip.x} y={tip.y} lines={tip.lines} /> : null}
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
          <defs>
            <linearGradient id="lss-bar" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stop-color={CHART_COLOURS.deep} />
              <stop offset="100%" stop-color={CHART_COLOURS.generation} />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((share) => (
            <g key={share}>
              <line x1={left} y1={yFor(max * share)} x2={left + plotW} y2={yFor(max * share)} stroke={CHART_COLOURS.grid} stroke-width="1" />
              <text x={left - 8} y={yFor(max * share) + 4} text-anchor="end" fill={CHART_COLOURS.axis} font-size="11">{formatNumber(max * share, 0)}</text>
            </g>
          ))}
          {!hidden.gen ? series.map((value, index) => {
            const barW = Math.max(slot - 14, 8);
            const x = left + index * slot + 7;
            const y = yFor(value);
            const h = plotTop + plotH - y;
            return (
              <g key={labels[index] ?? index} className={reduced ? '' : 'lss-pvf-rise'} style={{ transformOrigin: `${x + barW / 2}px ${plotTop + plotH}px` }}>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, 0)}
                  rx="6"
                  className="lss-pvf-bar"
                  fill="url(#lss-bar)"
                  tabIndex={0}
                  role="button"
                  aria-label={`${labels[index]} ${formatNumber(value, 0)} ${unit === 'gbp' ? 'pounds' : 'kilowatt hours'}`}
                  onPointerEnter={(event) => show(index, event.clientX, event.clientY, (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect())}
                  onFocus={(event) => {
                    const box = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                    setTip({ x: box.width * (x / width), y: 12, lines: [`${labels[index]}: ${formatNumber(value, 0)} ${unit === 'gbp' ? '£' : 'kWh'}`] });
                  }}
                />
                <text x={x + barW / 2} y={plotTop + plotH + 18} text-anchor="middle" fill={CHART_COLOURS.label} font-size="11">{labels[index]}</text>
              </g>
            );
          }) : null}
          {load && !hidden.use && unit === 'kwh' ? (
            <polyline
              fill="none"
              stroke={CHART_COLOURS.demand}
              stroke-width="2.5"
              points={load.map((value, index) => `${left + index * slot + slot / 2},${yFor(value)}`).join(' ')}
            />
          ) : null}
        </svg>
      </div>
      <details>
        <summary>{copy ? text(copy, 'results.showTable') : 'Show as table'}</summary>
        <table>
          <caption>{title}</caption>
          <tbody>
            {labels.map((label, index) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{formatNumber(series[index] ?? 0, 0)} {unit === 'gbp' ? '£' : 'kWh'}</td>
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
}: {
  title: string;
  summary: string;
  summer: ChartRow[];
  winter: ChartRow[];
  copy: CopyTree;
}) {
  const [season, setSeason] = useState<'summer' | 'winter'>('summer');
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const rows = season === 'summer' ? summer : winter;
  const bands = dayBands(rows);
  const max = Math.max(1, ...bands.map((band) => Math.max(band.generation, band.use)));
  const width = 640;
  const height = 260;
  const left = 44;
  const plotW = width - left - 12;
  const plotTop = 16;
  const plotH = 180;
  const xFor = (index: number) => left + (index / Math.max(rows.length - 1, 1)) * plotW;
  const yFor = (value: number) => plotTop + plotH - (value / max) * plotH;
  const area = (pick: (band: (typeof bands)[number]) => number) => bands.map((band, index) => `${index === 0 ? 'M' : 'L'} ${xFor(index)} ${yFor(pick(band))}`).join(' ') + ` L ${xFor(bands.length - 1)} ${yFor(0)} L ${xFor(0)} ${yFor(0)} Z`;
  const line = (pick: (band: (typeof bands)[number]) => number) => bands.map((band, index) => `${index === 0 ? 'M' : 'L'} ${xFor(index)} ${yFor(pick(band))}`).join(' ');
  return (
    <section className="lss-pvf-chart">
      <h3>{title}</h3>
      <p>{summary}</p>
      <div className="lss-pvf-chart-tools">
        <div className="lss-pvf-legend" role="group" aria-label="Season">
          <button type="button" aria-pressed={season === 'summer'} onClick={() => setSeason('summer')}>{text(copy, 'results.summer')}</button>
          <button type="button" aria-pressed={season === 'winter'} onClick={() => setSeason('winter')}>{text(copy, 'results.winter')}</button>
        </div>
        <Legend
          items={[
            { id: 'self', label: text(copy, 'results.selfSeries'), colour: CHART_COLOURS.deep },
            { id: 'export', label: text(copy, 'results.exportSeries'), colour: CHART_COLOURS.light },
            { id: 'use', label: text(copy, 'results.loadSeries'), colour: CHART_COLOURS.demand },
          ]}
          hidden={hidden}
          onToggle={(id) => setHidden((current) => ({ ...current, [id]: !current[id] }))}
        />
      </div>
      <div className="lss-pvf-chart-stage" onPointerLeave={() => setTip(null)}>
        {tip ? <Tip x={tip.x} y={tip.y} lines={tip.lines} /> : null}
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
          {!hidden.export ? <path d={area((band) => band.generation)} fill={CHART_COLOURS.light} /> : null}
          {!hidden.self ? <path d={area((band) => band.self)} fill={CHART_COLOURS.deep} opacity="0.9" /> : null}
          {!hidden.use ? <path d={line((band) => band.use)} fill="none" stroke={CHART_COLOURS.demand} stroke-width="2.5" /> : null}
          {bands.map((band, index) => (
            <rect
              key={rows[index].label}
              x={xFor(index) - 8}
              y={plotTop}
              width="16"
              height={plotH}
              fill="transparent"
              tabIndex={0}
              role="button"
              aria-label={`${rows[index].label}:00 generation ${formatNumber(band.generation, 1)} kilowatt hours`}
              onPointerEnter={(event) => {
                const box = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({
                  x: event.clientX - box.left,
                  y: event.clientY - box.top - 56,
                  lines: [`${rows[index].label}:00`, `Generation ${formatNumber(band.generation, 1)} kWh`, `Use ${formatNumber(band.use, 1)} kWh`, `Used on site ${formatNumber(band.self, 1)} kWh`],
                });
              }}
              onFocus={(event) => {
                const box = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({ x: box.width * (xFor(index) / width), y: 8, lines: [`${rows[index].label}:00`, `${formatNumber(band.generation, 1)} kWh`] });
              }}
            />
          ))}
        </svg>
      </div>
      <details>
        <summary>{text(copy, 'results.showTable')}</summary>
        <table>
          <caption>{title}</caption>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{formatNumber(row.generation, 1)}</td>
                <td>{formatNumber(row.load, 1)}</td>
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
}: {
  title: string;
  summary: string;
  selfKwh: number;
  exportKwh: number;
  importGbp: number | null;
  exportGbp: number | null;
  copy: CopyTree;
}) {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const share = splitShare(hidden.self ? 0 : selfKwh, hidden.export ? 0 : exportKwh);
  const r = 72;
  const c = 2 * Math.PI * r;
  const selfLen = (share.selfPct / 100) * c;
  const selfPounds = importGbp === null ? null : selfKwh * importGbp;
  const exportPounds = exportGbp === null ? null : exportKwh * exportGbp;
  return (
    <section className="lss-pvf-chart">
      <h3>{title}</h3>
      <p>{summary}</p>
      <Legend
        items={[
          { id: 'self', label: text(copy, 'results.selfSeries'), colour: CHART_COLOURS.deep },
          { id: 'export', label: text(copy, 'results.exportSeries'), colour: CHART_COLOURS.generation },
        ]}
        hidden={hidden}
        onToggle={(id) => setHidden((current) => ({ ...current, [id]: !current[id] }))}
      />
      <div className="lss-pvf-donut">
        <svg viewBox="0 0 200 200" role="img" aria-label={title}>
          <circle cx="100" cy="100" r={r} fill="none" stroke={CHART_COLOURS.light} stroke-width="22" />
          <circle
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke={CHART_COLOURS.deep}
            stroke-width="22"
            stroke-dasharray={`${selfLen} ${c - selfLen}`}
            stroke-linecap="round"
            transform="rotate(-90 100 100)"
          />
          <text x="100" y="96" text-anchor="middle" fill={CHART_COLOURS.label} font-size="28" font-weight="700">{formatNumber(share.selfPct, 0)}%</text>
          <text x="100" y="118" text-anchor="middle" fill={CHART_COLOURS.axis} font-size="12">{text(copy, 'results.selfSeries')}</text>
        </svg>
        <ul>
          <li>{text(copy, 'results.selfSeries')}: {formatNumber(selfKwh, 0)} kWh{selfPounds !== null ? `, ${formatGbp(selfPounds)}` : ''}</li>
          <li>{text(copy, 'results.exportSeries')}: {formatNumber(exportKwh, 0)} kWh{exportPounds !== null ? `, ${formatGbp(exportPounds)}` : ''}</li>
        </ul>
      </div>
      <details>
        <summary>{text(copy, 'results.showTable')}</summary>
        <table>
          <caption>{title}</caption>
          <tbody>
            <tr><th scope="row">{text(copy, 'results.selfSeries')}</th><td>{formatNumber(selfKwh, 0)} kWh</td></tr>
            <tr><th scope="row">{text(copy, 'results.exportSeries')}</th><td>{formatNumber(exportKwh, 0)} kWh</td></tr>
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function CashflowChart({ points, breakeven, breakevenLabel }: { points: Array<{ year: number; cumulative: number }>; breakeven: number | null; breakevenLabel: string }) {
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const width = 640;
  const height = 280;
  const left = 78;
  const plotW = width - left - 16;
  const plotTop = 28;
  const plotH = 190;
  const values = points.map((point) => point.cumulative);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(max - min, 1);
  const last = Math.max(points[points.length - 1]?.year ?? 1, 1);
  const xFor = (year: number) => left + (year / last) * plotW;
  const yFor = (value: number) => plotTop + ((max - value) / span) * plotH;
  const zero = yFor(0);
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xFor(point.year)} ${yFor(point.cumulative)}`).join(' ');
  const area = `${line} L ${xFor(last)} ${zero} L ${xFor(0)} ${zero} Z`;
  return (
    <div className="lss-pvf-chart-stage" onPointerLeave={() => setTip(null)}>
      {tip ? <Tip x={tip.x} y={tip.y} lines={tip.lines} /> : null}
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cumulative cash flow">
        <defs>
          <linearGradient id="lss-cash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color={CHART_COLOURS.generation} stop-opacity="0.85" />
            <stop offset="100%" stop-color={CHART_COLOURS.light} stop-opacity="0.2" />
          </linearGradient>
        </defs>
        <line x1={left} y1={zero} x2={left + plotW} y2={zero} stroke={CHART_COLOURS.grid} stroke-width="1.2" />
        <text x={left - 8} y={yFor(max) + 4} text-anchor="end" fill={CHART_COLOURS.axis} font-size="11">{formatNumber(max, 0)}</text>
        <text x={left - 8} y={zero + 4} text-anchor="end" fill={CHART_COLOURS.axis} font-size="11">0</text>
        <text x={left - 8} y={yFor(min) + 4} text-anchor="end" fill={CHART_COLOURS.axis} font-size="11">{formatNumber(min, 0)}</text>
        <path d={area} fill="url(#lss-cash)" />
        <path d={line} fill="none" stroke={CHART_COLOURS.deep} stroke-width="2.5" />
        {points.filter((point) => point.year % 5 === 0).map((point) => (
          <text key={point.year} x={xFor(point.year)} y={plotTop + plotH + 18} text-anchor="middle" fill={CHART_COLOURS.label} font-size="11">{point.year}</text>
        ))}
        {breakeven !== null ? (
          <g>
            <line x1={xFor(breakeven)} y1={plotTop} x2={xFor(breakeven)} y2={plotTop + plotH} stroke={CHART_COLOURS.demand} stroke-width="2" />
            <text x={Math.min(xFor(breakeven) + 14, width - 150)} y={plotTop + 14} fill={CHART_COLOURS.label} font-size="12">{breakevenLabel}</text>
          </g>
        ) : null}
        {points.map((point) => (
          <circle
            key={point.year}
            cx={xFor(point.year)}
            cy={yFor(point.cumulative)}
            r="6"
            fill="transparent"
            tabIndex={0}
            role="button"
            aria-label={`Year ${point.year} ${formatGbp(point.cumulative)}`}
            onPointerEnter={(event) => {
              const box = (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
              setTip({ x: event.clientX - box.left, y: event.clientY - box.top - 40, lines: [`Year ${point.year}`, formatGbp(point.cumulative)] });
            }}
            onFocus={() => setTip({ x: xFor(point.year), y: 8, lines: [`Year ${point.year}`, formatGbp(point.cumulative)] })}
          />
        ))}
      </svg>
    </div>
  );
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
    return (
      <SplitDonut
        title={title}
        summary={summary}
        selfKwh={rows[0]?.load ?? 0}
        exportKwh={rows[0]?.generation ?? 0}
        importGbp={null}
        exportGbp={null}
        copy={copy}
      />
    );
  }
  if (mode === 'day') {
    return <DayChart title={title} summary={summary} summer={rows} winter={rows} copy={copy} />;
  }
  return <MonthlyChart title={title} values={rows.map((row) => row.generation)} labels={rows.map((row) => row.label)} load={rows.map((row) => row.load)} copy={copy} />;
}
