import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export interface PdfLine {
  label: string;
  value: string;
}

export async function buildPdf(input: {
  title: string;
  brand: string;
  siteLine: string;
  prepared: string;
  dateLine: string;
  lines: PdfLine[];
  assumptions: PdfLine[];
  cannotTitle: string;
  cannot: string[];
  disclaimer: string;
  attributions: string[];
  mapNote: string;
  footer: string;
  fonts: { regular: ArrayBuffer; semibold: ArrayBuffer; bold: ArrayBuffer };
  logoOnDark?: ArrayBuffer;
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(input.title);
  pdf.setLanguage('en-GB');
  pdf.setAuthor(input.brand);
  pdf.setCreator(input.brand);
  const regular = await pdf.embedFont(input.fonts.regular, { subset: true });
  const semibold = await pdf.embedFont(input.fonts.semibold, { subset: true });
  const bold = await pdf.embedFont(input.fonts.bold, { subset: true });
  const pages: PDFPage[] = [];
  const margin = 42;
  const dark = rgb(14 / 255, 26 / 255, 20 / 255);
  const bright = rgb(82 / 255, 209 / 255, 30 / 255);
  let page = pdf.addPage([595.28, 841.89]);
  pages.push(page);
  let y = 720;
  if (input.logoOnDark) {
    const logo = await pdf.embedPng(input.logoOnDark);
    const logoWidth = 170;
    const logoHeight = (logo.height / logo.width) * logoWidth;
    const logoY = 841.89 - 18 - logoHeight;
    page.drawRectangle({ x: 0, y: logoY - 28, width: 595.28, height: 841.89 - (logoY - 28), color: dark });
    page.drawImage(logo, { x: margin, y: logoY, width: logoWidth, height: logoHeight });
    page.drawText(input.title, { x: margin, y: logoY - 22, size: 14, font: bold, color: rgb(1, 1, 1) });
    y = logoY - 48;
  } else {
    page.drawRectangle({ x: 0, y: 760, width: 595.28, height: 82, color: dark });
    page.drawText(input.brand, { x: margin, y: 804, size: 12, font: semibold, color: bright });
    page.drawText(input.title, { x: margin, y: 778, size: 16, font: bold, color: rgb(1, 1, 1) });
    y = 730;
  }
  const write = (value: string, font: PDFFont, size: number, color = dark) => {
    const lines = wrap(value, font, size, 595.28 - margin * 2);
    for (const line of lines) {
      if (y < 64) {
        page = pdf.addPage([595.28, 841.89]);
        pages.push(page);
        y = 790;
      }
      page.drawText(line, { x: margin, y, size, font, color });
      y -= size + 6;
    }
  };
  write(input.siteLine, regular, 12);
  if (input.prepared) {
    write(input.prepared, regular, 12);
  }
  write(input.dateLine, regular, 12);
  y -= 8;
  for (const line of input.lines) {
    write(line.label, semibold, 11);
    if (line.value && line.value !== line.label) {
      write(line.value, regular, 11);
    }
    y -= 4;
  }
  y -= 6;
  write(input.mapNote, regular, 10);
  y -= 8;
  for (const line of input.assumptions) {
    write(line.value ? `${line.label}: ${line.value}` : line.label, regular, 9);
  }
  y -= 8;
  if (input.cannotTitle) {
    write(input.cannotTitle, semibold, 12);
  }
  for (const item of input.cannot) {
    write(item, regular, 10);
  }
  y -= 8;
  write(input.disclaimer, regular, 9);
  y -= 8;
  for (const line of input.attributions) {
    write(line, regular, 9);
  }
  const total = pages.length;
  pages.forEach((item, index) => {
    const footerLines = wrap(input.footer, regular, 8, 430);
    footerLines.forEach((line, lineIndex) => {
      item.drawText(line, { x: margin, y: 40 - lineIndex * 10, size: 8, font: regular, color: dark });
    });
    item.drawText(`Page ${index + 1} of ${total}`, { x: 500, y: 40, size: 8, font: regular, color: dark });
  });
  return pdf.save();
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
  if (current) {
    lines.push(current);
  }
  return lines.length ? lines : [''];
}
