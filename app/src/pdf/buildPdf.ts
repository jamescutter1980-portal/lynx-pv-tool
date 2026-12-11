import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 36;
const DARK = rgb(60 / 255, 60 / 255, 59 / 255);
const GREEN = rgb(82 / 255, 209 / 255, 30 / 255);
const PALE = rgb(242 / 255, 242 / 255, 242 / 255);
const WHITE = rgb(1, 1, 1);
const MUTED = rgb(87 / 255, 87 / 255, 86 / 255);
const DEEP = rgb(27 / 255, 122 / 255, 14 / 255);
const GRID = rgb(141 / 255, 141 / 255, 142 / 255);

type Fonts = { regular: PDFFont; semibold: PDFFont; bold: PDFFont };
type IconName = 'sun' | 'bolt' | 'pound' | 'leaf';

export interface PdfReport {
  title: string;
  preparedFor: string;
  preparedLabel: string;
  siteLine: string;
  dateLine: string;
  indicative: string;
  figuresNote: string;
  example: boolean;
  exampleBadge: string;
  demoBanner: string;
  glanceTitle: string;
  glance: Array<{ label: string; value: string }>;
  kpis: Array<{ label: string; value: string | null; hint: string; icon: IconName }>;
  energyTitle: string;
  monthlyTitle: string;
  monthly: number[] | null;
  monthlyMissing: string;
  months: string[];
  specificLabel: string;
  specificValue: string;
  generationLabel: string;
  generationValue: string;
  assumptions: string[];
  costsTitle: string;
  costsEmpty: string;
  costs: Array<{ label: string; value: string; icon: IconName }>;
  costNotes: string[];
  cashflow: Array<{ year: number; cumulative: number }> | null;
  breakevenYear: number | null;
  breakevenMark: string;
  cashTitle: string;
  cashHelp: string;
  tariff: string[];
  environmentTitle: string;
  carbonLines: Array<{ label: string; value: string }>;
  carbonSource: string;
  carbonHidden: string;
  nextTitle: string;
  nextSteps: string[];
  contactTitle: string;
  contactLines: string[];
  disclaimer: string;
  followUp: string;
  footer: string;
  batteryLines?: string[];
  fonts: { regular: ArrayBuffer; semibold: ArrayBuffer; bold: ArrayBuffer };
  logoOnDark?: ArrayBuffer;
  logoOnLight?: ArrayBuffer;
}

export async function buildPdf(input: PdfReport): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(input.title);
  pdf.setLanguage('en-GB');
  pdf.setAuthor('Lynx Sustainable Solutions');
  const fonts = {
    regular: await pdf.embedFont(input.fonts.regular, { subset: true }),
    semibold: await pdf.embedFont(input.fonts.semibold, { subset: true }),
    bold: await pdf.embedFont(input.fonts.bold, { subset: true }),
  };
  const logoDark = input.logoOnDark ? await pdf.embedPng(input.logoOnDark) : undefined;
  const logoLight = input.logoOnLight ? await pdf.embedPng(input.logoOnLight) : undefined;
  const pages = [0, 1, 2, 3].map(() => pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]));
  drawCover(pages[0], input, fonts, logoDark);
  drawEnergy(pages[1], input, fonts, logoLight);
  drawCosts(pages[2], input, fonts, logoLight);
  drawClose(pages[3], input, fonts, logoLight);
  pages.forEach((page, index) => stamp(page, input.footer, index, pages.length, fonts.regular));
  return pdf.save();
}

function drawCover(page: PDFPage, input: PdfReport, fonts: Fonts, logo?: PDFImage) {
  page.drawRectangle({ x: 0, y: 548, width: PAGE_WIDTH, height: PAGE_HEIGHT - 548, color: DARK });
  if (logo) {
    const width = 156;
    const height = (logo.height / logo.width) * width;
    page.drawImage(logo, { x: MARGIN, y: PAGE_HEIGHT - 22 - height, width, height });
  }
  page.drawText(input.title, { x: MARGIN, y: 742, size: 24, font: fonts.bold, color: WHITE });
  page.drawRectangle({ x: MARGIN, y: 732, width: 84, height: 3, color: GREEN });
  page.drawText(input.preparedLabel, { x: MARGIN, y: 708, size: 9, font: fonts.semibold, color: GREEN });
  page.drawText(input.preparedFor, { x: MARGIN, y: 688, size: 14, font: fonts.bold, color: WHITE });
  page.drawText(input.dateLine, { x: MARGIN, y: 668, size: 11, font: fonts.regular, color: WHITE });
  if (input.followUp) {
    page.drawText(input.followUp, { x: MARGIN, y: 648, size: 12, font: fonts.semibold, color: WHITE });
  }
  if (input.demoBanner) {
    page.drawText(input.demoBanner, { x: MARGIN, y: 630, size: 11, font: fonts.semibold, color: WHITE });
  }
  if (input.example) badge(page, MARGIN, input.demoBanner ? 604 : 624, input.exampleBadge, fonts.semibold);

  const gap = 10;
  const cardW = (PAGE_WIDTH - MARGIN * 2 - gap * 3) / 4;
  const cardH = 132;
  const cardTop = 560;
  const cover = input.kpis.slice(0, 4);
  const valueSize = cover.reduce((size, kpi) => {
    if (!kpi.value) return size;
    return Math.min(size, fitSize(kpi.value, fonts.bold, cardW - 24, 16));
  }, 16);
  cover.forEach((kpi, index) => {
    kpiCard(page, MARGIN + index * (cardW + gap), cardTop, cardW, cardH, kpi, fonts, valueSize);
  });

  const artTop = 400;
  const artW = 250;
  drawPanelArt(page, MARGIN, artTop, artW, 250);
  const cardX = MARGIN + artW + 16;
  const cardWidth = PAGE_WIDTH - MARGIN - cardX;
  roundRect(page, cardX, artTop, cardWidth, 250, 16, PALE);
  page.drawText(input.glanceTitle, { x: cardX + 14, y: artTop - 24, size: 12, font: fonts.bold, color: DARK });
  page.drawRectangle({ x: cardX + 14, y: artTop - 32, width: 48, height: 2.5, color: GREEN });
  input.glance.slice(0, 6).forEach((row, index) => {
    const y = artTop - 58 - index * 32;
    page.drawText(row.label, { x: cardX + 14, y, size: 8, font: fonts.semibold, color: MUTED });
    page.drawText(fit(row.value, fonts.bold, 12, cardWidth - 28), { x: cardX + 14, y: y - 16, size: 12, font: fonts.bold, color: DARK });
  });
  page.drawText(input.indicative, { x: MARGIN, y: 78, size: 10, font: fonts.semibold, color: DARK });
}

function drawEnergy(page: PDFPage, input: PdfReport, fonts: Fonts, logo?: PDFImage) {
  let top = pageHeading(page, input.energyTitle, fonts, logo, false, '', input.demoBanner);
  if (input.monthly && input.monthly.length === 12) {
    page.drawText(input.monthlyTitle, { x: MARGIN, y: top, size: 12, font: fonts.semibold, color: DARK });
    const base = top - 186;
    drawBars(page, input.monthly, input.months, base, fonts);
    top = base - 28;
  } else {
    page.drawText(input.monthlyMissing, { x: MARGIN, y: top, size: 11, font: fonts.regular, color: MUTED });
    top -= 36;
  }
  const gap = 12;
  const cardW = (PAGE_WIDTH - MARGIN * 2 - gap) / 2;
  kpiCard(page, MARGIN, top, cardW, 86, { label: input.specificLabel, value: input.specificValue, hint: '', icon: 'sun' }, fonts);
  kpiCard(page, MARGIN + cardW + gap, top, cardW, 86, { label: input.generationLabel, value: input.generationValue, hint: '', icon: 'bolt' }, fonts);
  top -= 108;
  page.drawText('Assumptions', { x: MARGIN, y: top, size: 12, font: fonts.semibold, color: DARK });
  drawTable(page, input.assumptions.map(pair), top - 16, fonts, 48);
}

function drawCosts(page: PDFPage, input: PdfReport, fonts: Fonts, logo?: PDFImage) {
  let top = pageHeading(page, input.costsTitle, fonts, logo, input.example, input.exampleBadge, input.demoBanner);
  page.drawText(input.indicative, { x: MARGIN, y: top, size: 10, font: fonts.semibold, color: DARK });
  top -= 16;
  wrap(input.figuresNote || '', fonts.regular, 8, PAGE_WIDTH - MARGIN * 2).forEach((line) => {
    page.drawText(line, { x: MARGIN, y: top, size: 8, font: fonts.regular, color: DARK });
    top -= 10;
  });
  top -= 8;
  if (input.costs.length === 0) {
    roundRect(page, MARGIN, top, PAGE_WIDTH - MARGIN * 2, 78, 16, PALE);
    wrap(input.costsEmpty, fonts.regular, 13, PAGE_WIDTH - MARGIN * 2 - 28).forEach((line, index) => {
      page.drawText(line, { x: MARGIN + 16, y: top - 32 - index * 18, size: 13, font: fonts.regular, color: DARK });
    });
    top -= 100;
  } else {
    const gap = 12;
    const cardW = (PAGE_WIDTH - MARGIN * 2 - gap) / 2;
    const cardH = 92;
    input.costs.slice(0, 4).forEach((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      kpiCard(page, MARGIN + col * (cardW + gap), top - row * (cardH + gap), cardW, cardH, { ...item, hint: '' }, fonts);
    });
    top -= 2 * (cardH + gap) + 8;
  }
  if (input.batteryLines && input.batteryLines.length) {
    page.drawText('Solar and battery', { x: MARGIN, y: top, size: 12, font: fonts.semibold, color: DARK });
    top -= 8;
    top = drawTable(page, input.batteryLines.map(pair), top, fonts, 78);
    top -= 8;
  }
  if (input.costNotes.length) {
    top = drawTable(page, input.costNotes.map((note) => {
      const split = note.indexOf(':');
      return split > 0 ? { label: note.slice(0, split), value: note.slice(split + 1).trim() } : { label: note, value: '' };
    }), top, fonts, 80);
    top -= 12;
  }
  if (input.cashflow && input.cashflow.length > 1 && top > 280) {
    page.drawText(input.cashTitle, { x: MARGIN, y: top, size: 12, font: fonts.semibold, color: DARK });
    top -= 14;
    wrap(input.cashHelp, fonts.regular, 8, PAGE_WIDTH - MARGIN * 2).slice(0, 2).forEach((line) => {
      page.drawText(line, { x: MARGIN, y: top, size: 8, font: fonts.regular, color: MUTED });
      top -= 11;
    });
    const base = top - 150;
    drawCashflow(page, input.cashflow, input.breakevenYear, input.breakevenMark, base, fonts);
    top = base - 24;
  }
  if (input.tariff.length) {
    top -= 8;
    drawTable(page, input.tariff.map(pair), top, fonts, 64);
  }
}

function drawClose(page: PDFPage, input: PdfReport, fonts: Fonts, logo?: PDFImage) {
  let top = pageHeading(page, input.environmentTitle, fonts, logo, false, '', input.demoBanner);
  if (input.carbonLines.length === 0) {
    roundRect(page, MARGIN, top, PAGE_WIDTH - MARGIN * 2, 64, 16, PALE);
    page.drawText(input.carbonHidden, { x: MARGIN + 16, y: top - 36, size: 12, font: fonts.regular, color: DARK });
    top -= 84;
  } else {
    const gap = 12;
    const cardW = (PAGE_WIDTH - MARGIN * 2 - gap) / 2;
    input.carbonLines.slice(0, 2).forEach((row, index) => {
      kpiCard(page, MARGIN + index * (cardW + gap), top, cardW, 108, { label: row.label, value: row.value, hint: '', icon: 'leaf' }, fonts);
    });
    top -= 124;
    if (input.carbonSource) {
      wrap(input.carbonSource, fonts.regular, 8, PAGE_WIDTH - MARGIN * 2).slice(0, 3).forEach((line) => {
        page.drawText(line, { x: MARGIN, y: top, size: 8, font: fonts.regular, color: MUTED });
        top -= 11;
      });
      top -= 18;
    }
  }
  page.drawText(input.nextTitle, { x: MARGIN, y: top, size: 14, font: fonts.bold, color: DARK });
  page.drawRectangle({ x: MARGIN, y: top - 8, width: 48, height: 2.5, color: GREEN });
  top -= 24;
  const gap = 10;
  const cardW = (PAGE_WIDTH - MARGIN * 2 - gap * 2) / 3;
  const cardH = 132;
  input.nextSteps.slice(0, 3).forEach((step, index) => {
    const x = MARGIN + index * (cardW + gap);
    roundRect(page, x, top, cardW, cardH, 16, PALE);
    page.drawCircle({ x: x + 22, y: top - 26, size: 12, color: GREEN });
    page.drawText(String(index + 1), { x: x + 18, y: top - 30, size: 11, font: fonts.bold, color: DARK });
    wrap(step, fonts.regular, 9, cardW - 20).slice(0, 5).forEach((line, lineIndex) => {
      page.drawText(line, { x: x + 10, y: top - 54 - lineIndex * 12, size: 9, font: fonts.regular, color: DARK });
    });
  });
  top -= cardH + 18;
  if (input.followUp) {
    page.drawText(input.followUp, { x: MARGIN, y: top, size: 12, font: fonts.semibold, color: DARK });
    top -= 22;
  }
  const bandH = 78;
  roundRect(page, MARGIN, top, PAGE_WIDTH - MARGIN * 2, bandH, 16, DARK);
  page.drawText(input.contactTitle, { x: MARGIN + 16, y: top - 24, size: 13, font: fonts.bold, color: WHITE });
  input.contactLines.slice(0, 2).forEach((line, index) => {
    page.drawText(fit(line, fonts.regular, 11, PAGE_WIDTH - MARGIN * 2 - 32), { x: MARGIN + 16, y: top - 46 - index * 16, size: 11, font: fonts.regular, color: WHITE });
  });
  let noteY = top - bandH - 16;
  wrap(input.disclaimer, fonts.regular, 7.5, PAGE_WIDTH - MARGIN * 2).forEach((line) => {
    if (noteY < 58) return;
    page.drawText(line, { x: MARGIN, y: noteY, size: 7.5, font: fonts.regular, color: MUTED });
    noteY -= 9;
  });
}

function pageHeading(page: PDFPage, title: string, fonts: Fonts, logo: PDFImage | undefined, showBadge: boolean, badgeText: string, demoBanner: string): number {
  if (logo) {
    const width = 108;
    const height = (logo.height / logo.width) * width;
    page.drawImage(logo, { x: MARGIN, y: PAGE_HEIGHT - 16 - height, width, height });
  }
  const titleY = 760;
  page.drawText(title, { x: MARGIN, y: titleY, size: 20, font: fonts.bold, color: DARK });
  page.drawRectangle({ x: MARGIN, y: titleY - 8, width: 64, height: 3, color: GREEN });
  if (showBadge) badge(page, 300, titleY + 16, badgeText, fonts.semibold);
  let next = titleY - 28;
  if (demoBanner) {
    page.drawText(demoBanner, { x: MARGIN, y: next, size: 10, font: fonts.semibold, color: DARK });
    next -= 16;
  }
  return next;
}

function kpiCard(page: PDFPage, x: number, top: number, width: number, height: number, kpi: { label: string; value: string | null; hint: string; icon: IconName }, fonts: Fonts, valueSize?: number) {
  roundRect(page, x, top, width, height, 16, PALE);
  drawIcon(page, kpi.icon, x + 12, top - 14, GREEN, fonts.bold);
  wrap(kpi.label, fonts.semibold, 8, width - 36).slice(0, 2).forEach((line, index) => {
    page.drawText(line, { x: x + 32, y: top - 22 - index * 10, size: 8, font: fonts.semibold, color: MUTED });
  });
  if (kpi.value) {
    const size = valueSize ?? fitSize(kpi.value, fonts.bold, width - 24, 16);
    wrap(kpi.value, fonts.bold, size, width - 24).slice(0, 2).forEach((line, index) => {
      page.drawText(line, { x: x + 12, y: top - 58 - index * (size + 2), size, font: fonts.bold, color: DARK });
    });
  } else {
    wrap(kpi.hint, fonts.regular, 8, width - 24).slice(0, 3).forEach((line, index) => {
      page.drawText(line, { x: x + 12, y: top - 52 - index * 11, size: 8, font: fonts.regular, color: MUTED });
    });
  }
}

function drawBars(page: PDFPage, values: number[], labels: string[], base: number, fonts: Fonts) {
  const left = MARGIN + 46;
  const plotW = PAGE_WIDTH - MARGIN - left;
  const plotH = 150;
  const ticks = axisTicks(Math.max(...values, 1));
  const max = ticks[ticks.length - 1] || 1;
  const slot = plotW / values.length;
  ticks.forEach((value) => {
    const y = base + (value / max) * plotH;
    page.drawLine({ start: { x: left, y }, end: { x: left + plotW, y }, thickness: 0.6, color: GRID, opacity: 0.3 });
    page.drawText(grouped(value), { x: MARGIN, y: y - 3, size: 7, font: fonts.regular, color: MUTED });
  });
  const peak = values.reduce((best, value, index) => (value > values[best] ? index : best), 0);
  values.forEach((value, index) => {
    const bar = (value / max) * plotH;
    const barW = Math.max(slot * 0.62, 6);
    const x = left + index * slot + (slot - barW) / 2;
    page.drawRectangle({ x, y: base, width: barW, height: bar * 0.45, color: DEEP });
    page.drawRectangle({ x, y: base + bar * 0.45, width: barW, height: bar * 0.55, color: GREEN });
    page.drawText(labels[index] ?? '', { x, y: base - 12, size: 7, font: fonts.regular, color: DARK });
    if (index === peak) {
      page.drawText(labels[index] ?? '', { x, y: base + bar + 4, size: 8, font: fonts.bold, color: DARK });
    }
  });
}

function drawCashflow(page: PDFPage, points: Array<{ year: number; cumulative: number }>, breakeven: number | null, mark: string, base: number, fonts: Fonts) {
  const left = MARGIN + 42;
  const plotW = PAGE_WIDTH - MARGIN - left;
  const plotH = 132;
  const values = points.map((point) => point.cumulative);
  const ticks = moneyAxis(Math.min(0, ...values), Math.max(0, ...values));
  const min = ticks[0] ?? 0;
  const max = ticks[ticks.length - 1] ?? 1;
  const span = Math.max(max - min, 1);
  const last = Math.max(points[points.length - 1]?.year ?? 1, 1);
  const xFor = (year: number) => left + (year / last) * plotW;
  const yFor = (value: number) => base + ((value - min) / span) * plotH;
  const zero = yFor(0);
  ticks.forEach((tick) => {
    const y = yFor(tick);
    page.drawLine({ start: { x: left, y }, end: { x: left + plotW, y }, thickness: 0.6, color: GRID, opacity: 0.3 });
    page.drawText(moneyTick(tick), { x: MARGIN, y: y - 3, size: 7, font: fonts.regular, color: MUTED });
  });
  const above = cashPolygon(points, xFor, yFor, zero, 'above');
  const below = cashPolygon(points, xFor, yFor, zero, 'below');
  if (below) page.drawSvgPath(below, { x: 0, y: 0, color: GRID, opacity: 0.15 });
  if (above) page.drawSvgPath(above, { x: 0, y: 0, color: GREEN, opacity: 0.45 });
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    page.drawLine({
      start: { x: xFor(previous.year), y: yFor(previous.cumulative) },
      end: { x: xFor(point.year), y: yFor(point.cumulative) },
      thickness: 1.4,
      color: DEEP,
    });
  }
  [0, 5, 10, 15, 20, 25].filter((year) => year <= last).forEach((year) => {
    page.drawText(String(year), { x: xFor(year) - 4, y: base - 12, size: 7, font: fonts.regular, color: DARK });
  });
  const end = points[points.length - 1];
  if (end) {
    page.drawText(`${moneyTick(end.cumulative)} at year ${end.year}`, { x: xFor(end.year) - 78, y: yFor(end.cumulative) + 8, size: 8, font: fonts.bold, color: DARK });
  }
  if (breakeven !== null) {
    const x = xFor(breakeven);
    page.drawLine({ start: { x, y: base }, end: { x, y: base + plotH }, thickness: 1.5, color: DARK, dashArray: [4, 3] });
    page.drawText(mark, { x: Math.min(x + 6, PAGE_WIDTH - MARGIN - 90), y: base + plotH - 12, size: 8, font: fonts.bold, color: DARK });
  }
}

function cashPolygon(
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
    samples.push(point.year === undefined ? { year: 0, value: point.cumulative } : { year: point.year, value: point.cumulative });
  });
  const wanted = (value: number) => (side === 'above' ? value >= 0 : value <= 0);
  let path = '';
  let run: Array<{ year: number; value: number }> = [];
  const flush = () => {
    if (run.length < 2) {
      run = [];
      return;
    }
    const forward = run.map((sample, index) => `${index === 0 ? 'M' : 'L'} ${xFor(sample.year)} ${-yFor(sample.value)}`).join(' ');
    const last = run[run.length - 1];
    const first = run[0];
    path += `${forward} L ${xFor(last.year)} ${-zero} L ${xFor(first.year)} ${-zero} Z `;
    run = [];
  };
  samples.forEach((sample) => {
    if (wanted(sample.value)) run.push(sample);
    else flush();
  });
  flush();
  return path.trim();
}

function drawTable(page: PDFPage, rows: Array<{ label: string; value: string }>, top: number, fonts: Fonts, floor: number): number {
  const width = PAGE_WIDTH - MARGIN * 2;
  let y = top;
  rows.forEach((row, index) => {
    const left = wrap(row.label, fonts.semibold, 8, row.value ? width * 0.42 : width - 16);
    const right = row.value ? wrap(row.value, fonts.regular, 8, width * 0.5) : [];
    const height = Math.max(left.length, right.length, 1) * 11 + 8;
    if (y - height < floor) return;
    page.drawRectangle({ x: MARGIN, y: y - height, width, height, color: index % 2 === 0 ? PALE : WHITE });
    left.forEach((line, lineIndex) => page.drawText(line, { x: MARGIN + 8, y: y - 14 - lineIndex * 11, size: 8, font: fonts.semibold, color: DARK }));
    right.forEach((line, lineIndex) => page.drawText(line, { x: MARGIN + width * 0.46, y: y - 14 - lineIndex * 11, size: 8, font: fonts.regular, color: DARK }));
    y -= height;
  });
  return y;
}

function drawPanelArt(page: PDFPage, x: number, top: number, width: number, height: number) {
  roundRect(page, x, top, width, height, 16, PALE);
  page.drawCircle({ x: x + width - 42, y: top - 42, size: 18, color: GREEN });
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray / 8) * Math.PI * 2;
    page.drawLine({
      start: { x: x + width - 42 + Math.cos(angle) * 22, y: top - 42 + Math.sin(angle) * 22 },
      end: { x: x + width - 42 + Math.cos(angle) * 30, y: top - 42 + Math.sin(angle) * 30 },
      thickness: 2,
      color: GREEN,
    });
  }
  const cols = 4;
  const rows = 3;
  const gridX = x + 18;
  const gridTop = top - 78;
  const cellW = 36;
  const cellH = 44;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cellX = gridX + col * (cellW + 8);
      const cellTop = gridTop - row * (cellH + 8);
      roundRect(page, cellX, cellTop, cellW, cellH, 4, DARK);
      page.drawRectangle({ x: cellX + 4, y: cellTop - cellH + 4, width: cellW - 8, height: cellH - 8, color: GREEN });
    }
  }
}

function drawIcon(page: PDFPage, kind: IconName, x: number, top: number, color: ReturnType<typeof rgb>, font: PDFFont) {
  if (kind === 'sun') {
    page.drawCircle({ x: x + 7, y: top - 7, size: 4, color });
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = (ray / 8) * Math.PI * 2;
      page.drawLine({
        start: { x: x + 7 + Math.cos(angle) * 6, y: top - 7 + Math.sin(angle) * 6 },
        end: { x: x + 7 + Math.cos(angle) * 8.5, y: top - 7 + Math.sin(angle) * 8.5 },
        thickness: 1.2,
        color,
      });
    }
    return;
  }
  if (kind === 'bolt') {
    page.drawSvgPath('M 8 0 L 2 9 H 7 L 5 16 L 14 7 H 9 Z', { x, y: top, color });
    return;
  }
  if (kind === 'leaf') {
    page.drawSvgPath('M 2 14 C 2 5 11 1 15 1 C 13 8 8 14 2 14 Z', { x, y: top, color });
    return;
  }
  page.drawCircle({ x: x + 8, y: top - 8, size: 8, borderColor: color, borderWidth: 1.2 });
  page.drawText('£', { x: x + 4.5, y: top - 12, size: 10, font, color });
}

function badge(page: PDFPage, x: number, top: number, label: string, font: PDFFont) {
  const width = Math.min(font.widthOfTextAtSize(label, 8) + 16, 240);
  roundRect(page, x, top, width, 18, 9, PALE);
  page.drawText(label, { x: x + 8, y: top - 13, size: 8, font, color: DARK });
}

function pair(sentence: string): { label: string; value: string } {
  const index = sentence.indexOf(':');
  if (index > 0 && index < 48) {
    return { label: sentence.slice(0, index), value: sentence.slice(index + 1).trim() };
  }
  return { label: sentence, value: '' };
}

function stamp(page: PDFPage, footer: string, index: number, total: number, font: PDFFont) {
  const lines = wrap(footer, font, 7, 440);
  const lineHeight = 8;
  const topLine = 14 + (lines.length - 1) * lineHeight;
  lines.forEach((line, lineIndex) => {
    page.drawText(line, { x: MARGIN, y: topLine - lineIndex * lineHeight, size: 7, font, color: MUTED });
  });
  page.drawText(`Page ${index + 1} of ${total}`, { x: 500, y: topLine, size: 7, font, color: MUTED });
}

function roundRect(page: PDFPage, x: number, top: number, width: number, height: number, radius: number, color: ReturnType<typeof rgb>) {
  const r = Math.min(radius, width / 2, height / 2);
  const path = [
    `M ${r} 0`,
    `H ${width - r}`,
    `A ${r} ${r} 0 0 1 ${width} ${r}`,
    `V ${height - r}`,
    `A ${r} ${r} 0 0 1 ${width - r} ${height}`,
    `H ${r}`,
    `A ${r} ${r} 0 0 1 0 ${height - r}`,
    `V ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    'Z',
  ].join(' ');
  page.drawSvgPath(path, { x, y: top, color });
}

function wrap(value: string, font: PDFFont, size: number, width: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

function fitSize(value: string, font: PDFFont, width: number, preferred: number): number {
  let size = preferred;
  while (size > 11 && font.widthOfTextAtSize(value, size) > width) size -= 1;
  return size;
}

function fit(value: string, font: PDFFont, size: number, width: number): string {
  if (font.widthOfTextAtSize(value, size) <= width) return value;
  let next = value;
  while (next.length > 1 && font.widthOfTextAtSize(`${next}…`, size) > width) next = next.slice(0, -1);
  return `${next}…`;
}

function grouped(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function axisTicks(max: number): number[] {
  const pow = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  for (const scale of [pow / 10, pow, pow * 10]) {
    for (const base of [1, 2, 2.5, 5]) {
      const step = base * scale;
      if (!(step > 0)) continue;
      const top = Math.ceil((max * 1.001) / step) * step;
      const count = Math.round(top / step);
      if (count >= 3 && count <= 5) return Array.from({ length: count + 1 }, (_, index) => step * index);
    }
  }
  return [0, max];
}

function moneyAxis(min: number, max: number): number[] {
  const rough = Math.max(max - min, 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  let step = 10 * pow;
  for (const base of [1, 2, 2.5, 5, 10]) {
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

function moneyTick(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1000) return `${sign}£${Math.round(abs / 1000)}k`;
  return `${sign}£${Math.round(abs)}`;
}
