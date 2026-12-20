import { createRequire } from 'node:module';
import { createCanvas, GlobalFonts, loadImage, type SKRSContext2D } from '@napi-rs/canvas';
import mark from '../../public/brand/majmoo-mark.svg?raw';
import type { Preview } from './preview.ts';

const require = createRequire(import.meta.url);
for (const weight of [500, 600, 700]) {
  for (const [family, subset, alias] of [
    ['manrope', 'latin', 'Brand'], ['manrope', 'latin-ext', 'Extended'], ['noto-sans-arabic', 'arabic', 'Arabic'],
  ]) {
    const file = require.resolve(`@fontsource/${family}/files/${family}-${subset}-${weight}-normal.woff2`);
    if (!GlobalFonts.registerFromPath(file, alias)) throw new Error(`Could not load ${file}`);
  }
}

const left = 56;
const right = 1200 - left;
const width = right - left;
const white = '#eef1eb';
const mint = '#bef4c9';
const segments = new Intl.Segmenter('nl', { granularity: 'grapheme' });
const rosette = loadImage(Buffer.from(mark));

function type(ctx: SKRSContext2D, size: number, weight: number, tracking = 0) {
  ctx.font = `${weight} ${size}px Brand, Extended, Arabic`;
  ctx.letterSpacing = `${tracking * size}px`;
}

export function wrapText(text: string, maxWidth: number, count: number, measure: (text: string) => number) {
  let lastPair = text;
  const rows: string[] = [];
  while (text && measure(text) > maxWidth) {
    const last = rows.length === count - 1;
    const cuts = Array.from(segments.segment(text), part => part.index);
    let low = 0;
    let high = cuts.length;
    while (low + 1 < high) {
      const mid = Math.floor((low + high) / 2);
      if (measure(text.slice(0, cuts[mid]) + (last ? '…' : '')) <= maxWidth) low = mid;
      else high = mid;
    }
    const limit = cuts[low];
    if (last) return { rows: [...rows, text.slice(0, limit).trimEnd() + '…'], truncated: true };
    const space = text.lastIndexOf(' ', limit);
    const cut = space > 0 ? space : limit;
    rows.push(text.slice(0, cut));
    lastPair = text;
    text = text.slice(cut).trimStart();
  }
  if (text) rows.push(text);
  if (rows.length >= 2) {
    let best = Infinity;
    for (const match of lastPair.matchAll(/ /g)) {
      const first = lastPair.slice(0, match.index);
      const second = lastPair.slice(match.index + 1);
      const a = measure(first);
      const b = measure(second);
      const penalty = Math.abs(a - b) + (first.endsWith(',') ? 0 : maxWidth);
      if (a <= maxWidth && b <= maxWidth && penalty < best) {
        rows.splice(-2, 2, first, second);
        best = penalty;
      }
    }
  }
  return { rows, truncated: false };
}

function block(ctx: SKRSContext2D, text: string, size: number, weight: number, count: number, tracking = 0) {
  const spacing = /\p{Script=Arabic}/u.test(text) ? 0 : tracking;
  type(ctx, size, weight, spacing);
  const { rows, truncated } = wrapText(text, width, count, value => ctx.measureText(value).width);
  let height = 0;
  let baseline = 0;
  const lines = rows.map((row, i) => {
    const metrics = ctx.measureText(row);
    // Marks above and below Arabic letters can extend beyond the usual line height.
    const top = i ? height + size * 0.12 : 0;
    baseline = Math.max(i ? baseline + size * 1.12 : 0, top + metrics.actualBoundingBoxAscent);
    height = baseline + metrics.actualBoundingBoxDescent;
    return { row, baseline };
  });
  return { size, weight, spacing, lines, height, truncated };
}

function heading(ctx: SKRSContext2D, title: string, maxHeight: number) {
  for (let size = 88; size > 42; size -= 2) {
    const result = block(ctx, title, size, 600, 5, -0.035);
    if (!result.truncated && result.height <= maxHeight) return result;
  }
  for (let count = 5; ; count--) {
    const result = block(ctx, title, 42, 600, count, -0.035);
    if (result.height <= maxHeight || count === 1) return result;
  }
}

export async function renderPreview({ cover }: Preview): Promise<Buffer> {
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#101210';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(await rosette, left, 48, 56, 56);
  ctx.fillStyle = white;
  type(ctx, 45, 700, -0.035);
  ctx.fillText('Majmoo.nl', left + 66, 93);
  type(ctx, 32, 600);
  ctx.fillText(cover.kind, right - ctx.measureText(cover.kind).width, 88);

  const bottom = cover.date ? 470 : cover.details ? 510 : 540;
  const speakers = block(ctx, cover.speakers, 40, 600, 2, -0.015);
  const organisers = block(ctx, cover.organisers, 34, 500, 2);
  const speakerGap = speakers.height ? 30 : 0;
  const organiserGap = organisers.height ? (speakers.height ? 16 : 30) : 0;
  const credits = speakerGap + speakers.height + organiserGap + organisers.height;
  const title = heading(ctx, cover.title, bottom - 152 - credits);
  let y = (bottom + 104 - title.height - credits) / 2;
  function draw(part: ReturnType<typeof block>, color: string, gap: number) {
    y += gap;
    type(ctx, part.size, part.weight, part.spacing);
    ctx.fillStyle = color;
    for (const { row, baseline } of part.lines) ctx.fillText(row, left, y + baseline);
    y += part.height;
  }
  draw(title, white, 0);
  draw(speakers, mint, speakerGap);
  draw(organisers, '#c2cbc1', organiserGap);

  type(ctx, 28, 700);
  ctx.fillStyle = white;
  const domain = 'Majmoo.nl';
  const domainLeft = right - ctx.measureText(domain).width;
  ctx.fillText(domain, domainLeft, 574);
  if (cover.details) {
    ctx.fillStyle = '#343934';
    ctx.fillRect(left, bottom, width, 2);
    ctx.fillStyle = white;
    type(ctx, 34, 700);
    if (cover.date) ctx.fillText(cover.date, left, 528);
    type(ctx, 32, 500);
    const [details = ''] = wrapText(cover.details, domainLeft - left - 40, 1, text => ctx.measureText(text).width).rows;
    ctx.fillText(details, left, 574);
  }
  return canvas.encode('jpeg', 90);
}
