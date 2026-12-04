import { text, type CopyTree } from './i18n';
import { formatNumber } from './format';

export interface ChartRow {
  label: string;
  generation: number;
  load: number;
}

export function CashflowChart({ points, breakeven }: { points: Array<{ year: number; cumulative: number }>; breakeven: number | null }) {
  const width = 640;
  const height = 220;
  const values = points.map((point) => point.cumulative);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(max - min, 1);
  const xFor = (year: number) => 36 + (year / Math.max(points[points.length - 1]?.year ?? 1, 1)) * (width - 52);
  const yFor = (value: number) => 24 + ((max - value) / span) * 160;
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${xFor(point.year)} ${yFor(point.cumulative)}`).join(' ');
  const zero = yFor(0);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Cumulative cash flow">
      <line x1="36" y1={zero} x2={width - 16} y2={zero} stroke="#666666" stroke-width="1" />
      <path d={line} fill="none" stroke="#0E1A14" stroke-width="3" />
      {breakeven !== null ? <line x1={xFor(breakeven)} y1="20" x2={xFor(breakeven)} y2="190" stroke="#65BC46" stroke-width="2" /> : null}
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
