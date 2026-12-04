import { text, type CopyTree } from './i18n';
import { formatNumber } from './format';

export interface ChartRow {
  label: string;
  generation: number;
  load: number;
}

function moneyTick(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) return `${sign}£${formatNumber(abs / 1000, 0)}k`;
  return `${sign}£${formatNumber(abs, 0)}`;
}

export function MonthlyChart({ title, values, labels }: { title: string; values: number[]; labels: string[] }) {
  const width = 640;
  const height = 280;
  const left = 54;
  const plotW = width - left - 12;
  const plotTop = 28;
  const plotH = 190;
  const max = Math.max(...values, 1);
  const slot = plotW / Math.max(values.length, 1);
  const yFor = (value: number) => plotTop + plotH - (value / max) * plotH;
  const ticks = [0, 0.5, 1].map((share) => max * share);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} y1={yFor(tick)} x2={left + plotW} y2={yFor(tick)} stroke="#d5ddd4" stroke-width="1" />
          <text x={left - 6} y={yFor(tick) + 4} text-anchor="end" fill="#333333" font-size="11">{formatNumber(tick, 0)}</text>
        </g>
      ))}
      {values.map((value, index) => {
        const bar = (value / max) * plotH;
        const x = left + index * slot + 6;
        const peak = value >= max * 0.92;
        return (
          <g key={labels[index] ?? index}>
            <rect x={x} y={yFor(value)} width={Math.max(slot - 12, 8)} height={bar} fill="#65BC46" />
            {peak ? <text x={x} y={yFor(value) - 4} fill="#0E1A14" font-size="11">{formatNumber(value, 0)}</text> : null}
            <text x={x} y={plotTop + plotH + 16} fill="#333333" font-size="11">{labels[index]}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function CashflowChart({ points, breakeven, breakevenLabel }: { points: Array<{ year: number; cumulative: number }>; breakeven: number | null; breakevenLabel: string }) {
  const width = 640;
  const height = 280;
  const left = 58;
  const plotW = width - left - 16;
  const plotTop = 36;
  const plotH = 180;
  const values = points.map((point) => point.cumulative);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(max - min, 1);
  const last = Math.max(points[points.length - 1]?.year ?? 1, 1);
  const xFor = (year: number) => left + (year / last) * plotW;
  const yFor = (value: number) => plotTop + ((max - value) / span) * plotH;
  const zero = yFor(0);
  const ticks = [min, min / 2, 0, max / 2, max];
  const bands: Array<{ above: boolean; d: string }> = [];
  for (let index = 1; index < points.length; index += 1) {
    const a = { x: xFor(points[index - 1].year), y: yFor(points[index - 1].cumulative), v: points[index - 1].cumulative };
    const b = { x: xFor(points[index].year), y: yFor(points[index].cumulative), v: points[index].cumulative };
    const quad = (start: typeof a, end: typeof b) => `M ${start.x} ${start.y} L ${end.x} ${end.y} L ${end.x} ${zero} L ${start.x} ${zero} Z`;
    if ((a.v >= 0) === (b.v >= 0)) {
      bands.push({ above: a.v >= 0, d: quad(a, b) });
    } else {
      const t = a.v / (a.v - b.v);
      const mid = { x: a.x + (b.x - a.x) * t, y: zero, v: 0 };
      bands.push({ above: a.v >= 0, d: quad(a, mid) });
      bands.push({ above: b.v >= 0, d: quad(mid, b) });
    }
  }
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xFor(point.year)} ${yFor(point.cumulative)}`).join(' ');
  const marks = [0, 5, 10, 15, 20, 25].filter((year) => year <= last);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cumulative cash flow">
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} y1={yFor(tick)} x2={left + plotW} y2={yFor(tick)} stroke="#d5ddd4" stroke-width="1" />
          <text x={left - 6} y={yFor(tick) + 4} text-anchor="end" fill="#333333" font-size="11">{moneyTick(tick)}</text>
        </g>
      ))}
      {bands.map((band, index) => <path key={index} d={band.d} fill={band.above ? '#65BC46' : '#8C2F2F'} opacity="0.85" />)}
      <line x1={left} y1={zero} x2={left + plotW} y2={zero} stroke="#0E1A14" stroke-width="1.4" />
      <path d={line} fill="none" stroke="#0E1A14" stroke-width="2.5" />
      {marks.map((year) => <text key={year} x={xFor(year)} y={plotTop + plotH + 18} text-anchor="middle" fill="#333333" font-size="11">{year}</text>)}
      {breakeven !== null ? (
        <g>
          <line x1={xFor(breakeven)} y1={plotTop} x2={xFor(breakeven)} y2={plotTop + plotH} stroke="#65BC46" stroke-width="2" />
          <text x={Math.min(xFor(breakeven) + 6, width - 120)} y={plotTop + 14} fill="#0E1A14" font-size="12">{breakevenLabel}</text>
        </g>
      ) : null}
    </svg>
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
  const max = Math.max(1, ...rows.flatMap((row) => [row.generation, row.load]));
  const width = 640;
  const height = 220;
  const slot = width / Math.max(rows.length, 1);
  return (
    <section class="lss-pvf-chart">
      <h3>{title}</h3>
      <p>{summary}</p>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
        <pattern id="lss-pvf-hatch" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 6 L6 0" stroke="#0E1A14" stroke-width="1" />
        </pattern>
        {rows.map((row, index) => {
          const genH = (row.generation / max) * 160;
          const loadH = (row.load / max) * 160;
          const x = index * slot + 8;
          return (
            <g key={row.label}>
              <rect x={x} y={180 - genH} width={Math.max(slot / 3, 4)} height={genH} fill="#0E1A14" />
              <rect x={x + slot / 3} y={180 - loadH} width={Math.max(slot / 3, 4)} height={loadH} fill="url(#lss-pvf-hatch)" stroke="#0E1A14" />
            </g>
          );
        })}
      </svg>
      <p class="lss-pvf-legend">
        <span class="lss-pvf-swatch lss-pvf-swatch-solid" /> {text(copy, 'results.generationSeries')}
        <span class="lss-pvf-swatch lss-pvf-swatch-hatch" /> {mode === 'split' ? text(copy, 'results.exportSeries') : text(copy, 'results.loadSeries')}
      </p>
      <details>
        <summary>{text(copy, 'results.showTable')}</summary>
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">{mode === 'day' ? text(copy, 'results.hour') : text(copy, 'results.month')}</th>
              <th scope="col">{text(copy, 'results.generationSeries')}</th>
              <th scope="col">{mode === 'split' ? text(copy, 'results.selfSeries') : text(copy, 'results.loadSeries')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{formatNumber(row.generation)}</td>
                <td>{formatNumber(row.load)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
