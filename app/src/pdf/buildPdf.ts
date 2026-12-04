import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 36;
const DARK = rgb(14 / 255, 26 / 255, 20 / 255);
const GREEN = rgb(101 / 255, 188 / 255, 70 / 255);
const PALE = rgb(226 / 255, 237 / 255, 191 / 255);
const WHITE = rgb(1, 1, 1);
const MUTED = rgb(51 / 255, 51 / 255, 51 / 255);

export interface PdfReport {
  title: string;
  siteLine: string;
  dateLine: string;
  indicative: string;
  kpis: Array<{ label: string; value: string | null; hint: string }>;
  energyTitle: string;
  monthly: number[] | null;
  monthlyMissing: string;
  months: string[];
  specificLabel: string;
  specificValue: string;
  assumptions: string[];
  costsTitle: string;
  costsEmpty: string;
  costs: Array<{ label: string; value: string }>;
  cashflow: Array<{ year: number; cumulative: number }> | null;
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
  footer: string;
  fonts: { regular: ArrayBuffer; semibold: ArrayBuffer; bold: ArrayBuffer };
  logoOnDark?: ArrayBuffer;
}

export async function buildPdf(input: PdfReport): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(input.title);
  pdf.setLanguage('en-GB');
  pdf.setAuthor('Lynx Sustainable Solutions');
  const regular = await pdf.embedFont(input.fonts.regular, { subset: true });
  const semibold = await pdf.embedFont(input.fonts.semibold, { subset: true });
  const bold = await pdf.embedFont(input.fonts.bold, { subset: true });
  const logo = input.logoOnDark ? await pdf.embedPng(input.logoOnDark) : undefined;
  const pages = [pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]), pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]), pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]), pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])];

  drawCover(pages[0], input, { regular, semibold, bold }, logo);
  drawEnergy(pages[1], input, { regular, semibold, bold });
  drawCosts(pages[2], input, { regular, semibold, bold });
  drawClose(pages[3], input, { regular, semibold, bold });
  pages.forEach((page, index) => stamp(page, input.footer, index, pages.length, regular));
  return pdf.save();
}

function drawCover(page: PDFPage, input: PdfReport, fonts: { regular: PDFFont; semibold: PDFFont; bold: PDFFont }, logo?: Awaited<ReturnType<PDFDocument['embedPng']>>) {
  page.drawRectangle({ x: 0, y: 470, width: PAGE_WIDTH, height: PAGE_HEIGHT - 470, color: DARK });
  if (logo) {
    const width = 168;
    const height = (logo.height / logo.width) * width;
    page.drawImage(logo, { x: MARGIN, y: PAGE_HEIGHT - 28 - height, width, height });
  }
  page.drawText(input.title, { x: MARGIN, y: 690, size: 22, font: fonts.bold, color: WHITE });
  let y = 658;
  for (const line of wrap(input.siteLine, fonts.regular, 13, 500)) {
    page.drawText(line, { x: MARGIN, y, size: 13, font: fonts.regular, color: WHITE });
    y -= 18;
  }
  page.drawText(input.dateLine, { x: MARGIN, y: y - 4, size: 12, font: fonts.regular, color: WHITE });
  const gap = 12;
  const cardW = (PAGE_WIDTH - MARGIN * 2 - gap * 3) / 4;
  const cardTop = 520;
  input.kpis.slice(0, 4).forEach((kpi, index) => {
    const x = MARGIN + index * (cardW + gap);
    roundRect(page, x, cardTop, cardW, 118, 16, PALE);
    const label = wrap(kpi.label, fonts.semibold, 8, cardW - 16);
    label.forEach((line, lineIndex) => {
      page.drawText(line, { x: x + 10, y: cardTop - 22 - lineIndex * 11, size: 8, font: fonts.semibold, color: DARK });
    });
    if (kpi.value) {
      wrap(kpi.value, fonts.bold, 13, cardW - 16).slice(0, 3).forEach((line, lineIndex) => {
        page.drawText(line, { x: x + 10, y: cardTop - 58 - lineIndex * 16, size: 13, font: fonts.bold, color: DARK });
      });
    } else {
      wrap(kpi.hint, fonts.regular, 8, cardW - 16).slice(0, 4).forEach((line, lineIndex) => {
        page.drawText(line, { x: x + 10, y: cardTop - 52 - lineIndex * 11, size: 8, font: fonts.regular, color: MUTED });
      });
    }
  });
  page.drawText(input.indicative, { x: MARGIN, y: cardTop - 146, size: 11, font: fonts.semibold, color: DARK });
}

function drawEnergy(page: PDFPage, input: PdfReport, fonts: { regular: PDFFont; semibold: PDFFont; bold: PDFFont }) {
  page.drawText(input.energyTitle, { x: MARGIN, y: 790, size: 20, font: fonts.bold, color: DARK });
  const monthly = input.monthly;
  if (monthly && monthly.length === 12) {
    drawBars(page, monthly, input.months, 560, fonts.regular);
  } else {
    page.drawText(input.monthlyMissing, { x: MARGIN, y: 740, size: 11, font: fonts.regular, color: MUTED });
  }
  page.drawText(input.specificLabel, { x: MARGIN, y: 530, size: 12, font: fonts.semibold, color: DARK });
  page.drawText(input.specificValue, { x: MARGIN, y: 512, size: 12, font: fonts.regular, color: DARK });
  const cardTop = 470;
  roundRect(page, MARGIN, cardTop, PAGE_WIDTH - MARGIN * 2, 220, 16, PALE);
  let y = cardTop - 22;
  input.assumptions.slice(0, 12).forEach((line) => {
    for (const row of wrap(line, fonts.regular, 9, PAGE_WIDTH - MARGIN * 2 - 28)) {
      if (y < 96) return;
      page.drawText(row, { x: MARGIN + 14, y, size: 9, font: fonts.regular, color: DARK });
      y -= 14;
    }
  });
}

function drawCosts(page: PDFPage, input: PdfReport, fonts: { regular: PDFFont; semibold: PDFFont; bold: PDFFont }) {
  page.drawText(input.costsTitle, { x: MARGIN, y: 790, size: 20, font: fonts.bold, color: DARK });
  page.drawText(input.indicative, { x: MARGIN, y: 766, size: 11, font: fonts.semibold, color: DARK });
  if (input.costs.length === 0) {
    const cardTop = 730;
    roundRect(page, MARGIN, cardTop, PAGE_WIDTH - MARGIN * 2, 88, 16, PALE);
    wrap(input.costsEmpty, fonts.regular, 12, PAGE_WIDTH - MARGIN * 2 - 28).forEach((line, index) => {
      page.drawText(line, { x: MARGIN + 14, y: cardTop - 28 - index * 16, size: 12, font: fonts.regular, color: DARK });
    });
  } else {
    let y = 740;
    input.costs.forEach((row) => {
      page.drawText(row.label, { x: MARGIN, y, size: 10, font: fonts.semibold, color: DARK });
      y -= 14;
      for (const line of wrap(row.value, fonts.regular, 12, PAGE_WIDTH - MARGIN * 2)) {
        page.drawText(line, { x: MARGIN, y, size: 12, font: fonts.regular, color: DARK });
        y -= 16;
      }
      y -= 6;
    });
    if (input.cashflow && input.cashflow.length > 1) {
      page.drawText(input.cashTitle, { x: MARGIN, y: Math.min(y, 430), size: 12, font: fonts.semibold, color: DARK });
      drawCashflow(page, input.cashflow, 250);
      wrap(input.cashHelp, fonts.regular, 8, PAGE_WIDTH - MARGIN * 2).forEach((line, index) => {
        page.drawText(line, { x: MARGIN, y: 232 - index * 11, size: 8, font: fonts.regular, color: MUTED });
      });
    }
  }
  let noteY = input.costs.length === 0 ? 610 : 150;
  for (const line of input.tariff.slice(0, 8)) {
    if (noteY < 72) break;
    for (const row of wrap(line, fonts.regular, 9, PAGE_WIDTH - MARGIN * 2)) {
      if (noteY < 72) break;
      page.drawText(row, { x: MARGIN, y: noteY, size: 9, font: fonts.regular, color: MUTED });
      noteY -= 12;
    }
  }
}

function drawClose(page: PDFPage, input: PdfReport, fonts: { regular: PDFFont; semibold: PDFFont; bold: PDFFont }) {
  page.drawText(input.environmentTitle, { x: MARGIN, y: 790, size: 20, font: fonts.bold, color: DARK });
  let y = 760;
  if (input.carbonLines.length === 0) {
    page.drawText(input.carbonHidden, { x: MARGIN, y, size: 11, font: fonts.regular, color: DARK });
    y -= 28;
  } else {
    input.carbonLines.forEach((row) => {
      page.drawText(row.label, { x: MARGIN, y, size: 10, font: fonts.semibold, color: DARK });
      y -= 14;
      page.drawText(row.value, { x: MARGIN, y, size: 14, font: fonts.bold, color: DARK });
      y -= 22;
    });
    if (input.carbonSource) {
      for (const line of wrap(input.carbonSource, fonts.regular, 8, PAGE_WIDTH - MARGIN * 2)) {
        page.drawText(line, { x: MARGIN, y, size: 8, font: fonts.regular, color: MUTED });
        y -= 11;
      }
      y -= 8;
    }
  }
  y -= 16;
  page.drawText(input.nextTitle, { x: MARGIN, y, size: 14, font: fonts.bold, color: DARK });
  y -= 20;
  input.nextSteps.forEach((step, index) => {
    const lines = wrap(`${index + 1}. ${step}`, fonts.regular, 11, PAGE_WIDTH - MARGIN * 2);
    lines.forEach((line) => {
      page.drawText(line, { x: MARGIN, y, size: 11, font: fonts.regular, color: DARK });
      y -= 15;
    });
    y -= 4;
  });
  y -= 8;
  page.drawText(input.contactTitle, { x: MARGIN, y, size: 14, font: fonts.bold, color: DARK });
  y -= 18;
  input.contactLines.forEach((line) => {
    page.drawText(line, { x: MARGIN, y, size: 11, font: fonts.regular, color: DARK });
    y -= 15;
  });
  y -= 10;
  for (const line of wrap(input.disclaimer, fonts.regular, 8, PAGE_WIDTH - MARGIN * 2)) {
    if (y < 58) break;
    page.drawText(line, { x: MARGIN, y, size: 8, font: fonts.regular, color: MUTED });
    y -= 11;
  }
}

function drawBars(page: PDFPage, values: number[], labels: string[], base: number, font: PDFFont) {
  const max = Math.max(...values, 1);
  const slot = (PAGE_WIDTH - MARGIN * 2) / values.length;
  values.forEach((value, index) => {
    const bar = (value / max) * 150;
    const x = MARGIN + index * slot + 6;
    page.drawRectangle({ x, y: base, width: Math.max(slot - 14, 8), height: bar, color: GREEN });
    page.drawText(labels[index] ?? '', { x, y: base - 14, size: 8, font, color: DARK });
  });
}

function drawCashflow(page: PDFPage, points: Array<{ year: number; cumulative: number }>, base: number) {
  const width = PAGE_WIDTH - MARGIN * 2;
  const height = 140;
  const values = points.map((point) => point.cumulative);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(max - min, 1);
  const last = Math.max(points[points.length - 1]?.year ?? 1, 1);
  const xFor = (year: number) => MARGIN + (year / last) * width;
  const yFor = (value: number) => base + ((value - min) / span) * height;
  page.drawLine({ start: { x: MARGIN, y: yFor(0) }, end: { x: MARGIN + width, y: yFor(0) }, thickness: 0.6, color: MUTED });
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    page.drawLine({
      start: { x: xFor(previous.year), y: yFor(previous.cumulative) },
      end: { x: xFor(point.year), y: yFor(point.cumulative) },
      thickness: 1.6,
      color: DARK,
    });
  }
  const crossed = points.find((point) => point.year > 0 && point.cumulative >= 0);
  if (crossed) {
    page.drawLine({ start: { x: xFor(crossed.year), y: base }, end: { x: xFor(crossed.year), y: base + height }, thickness: 1.2, color: GREEN });
  }
}

function stamp(page: PDFPage, footer: string, index: number, total: number, font: PDFFont) {
  const lines = wrap(footer, font, 8, 430);
  lines.forEach((line, lineIndex) => {
    page.drawText(line, { x: MARGIN, y: 40 - lineIndex * 10, size: 8, font, color: MUTED });
  });
  page.drawText(`Page ${index + 1} of ${total}`, { x: 500, y: 40, size: 8, font, color: MUTED });
}

function roundRect(page: PDFPage, x: number, y: number, width: number, height: number, radius: number, color: ReturnType<typeof rgb>) {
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
  page.drawSvgPath(path, { x, y, color });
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

