import { createRequire } from 'node:module';
import { createCanvas, GlobalFonts, loadImage, type SKRSContext2D } from '@napi-rs/canvas';
import mark from '../../public/brand/majmoo-mark.svg?raw';
import scene from '../../public/brand/moonrise.svg?raw';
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

const left = 540;
const right = 1146;
const width = right - left;
const white = '#eef1eb';
const mint = '#bef4c9';
const segments = new Intl.Segmenter('nl', { granularity: 'grapheme' });
const artwork = Promise.all([scene, mark].map(svg => loadImage(Buffer.from(svg))));

function type(ctx: SKRSContext2D, size: number, weight: number, tracking = 0) {
  ctx.font = `${weight} ${size}px Brand, Extended, Arabic`;
  ctx.letterSpacing = `${tracking * size}px`;
}

export function wrapText(text: string, maxWidth: number, count: number, measure: (text: string) => number) {
  const original = text;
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
    text = text.slice(cut).trimStart();
  }
  if (text) rows.push(text);
  if (rows.length === 2) {
    let best = Infinity;
    for (const match of original.matchAll(/ /g)) {
      const first = original.slice(0, match.index);
      const second = original.slice(match.index + 1);
      const a = measure(first);
      const b = measure(second);
      const penalty = Math.abs(a - b) + (first.endsWith(',') ? 0 : maxWidth);
      if (a <= maxWidth && b <= maxWidth && penalty < best) {
        rows.splice(0, 2, first, second);
        best = penalty;
      }
    }
  }
  return { rows, truncated: false };
}

function heading(ctx: SKRSContext2D, title: string, maxHeight: number) {
  for (let size = 76; ; size -= 2) {
    type(ctx, size, 600, /\p{Script=Arabic}/u.test(title) ? 0 : -0.035);
    const step = Math.ceil(size * 1.12);
    const count = Math.min(4, Math.floor(maxHeight / step));
    const { rows, truncated } = wrapText(title, width, count, text => ctx.measureText(text).width);
    if (size <= 42 || !truncated) return { rows, step };
  }
}

export async function renderPreview({ cover }: Preview): Promise<Buffer> {
  const [moonrise, rosette] = await artwork;
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#101210';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const crop = 488 * moonrise.height / canvas.height;
  ctx.drawImage(moonrise, (moonrise.width - crop) * 0.86, 0, crop, moonrise.height, 0, 0, 488, canvas.height);
  ctx.drawImage(rosette, left, 52, 56, 56);
  ctx.fillStyle = white;
  type(ctx, 45, 700, -0.035);
  ctx.fillText('Majmoo.nl', left + 66, 97);
  type(ctx, 29, 600);
  ctx.fillText(cover.kind, right - ctx.measureText(cover.kind).width, 92);

  type(ctx, 34, 600);
  const measure = (text: string) => ctx.measureText(text).width;
  const { rows: speakers } = wrapText(cover.subtitle, width, 2, measure);
  const subtitleHeight = speakers.length ? 18 + speakers.length * 44 : 0;
  const bottom = cover.date ? 470 : 550;
  const { rows, step } = heading(ctx, cover.title, bottom - 146 - subtitleHeight);
  const height = rows.length * step + subtitleHeight;
  let y = (bottom + 120 - height) / 2;
  for (const row of rows) {
    ctx.fillText(row, left, y + step * 0.79);
    y += step;
  }
  type(ctx, 34, 600);
  ctx.fillStyle = mint;
  for (const speaker of speakers) {
    y += 44;
    ctx.fillText(speaker, left, y + 7);
  }

  let showDomain = true;
  if (cover.date) {
    ctx.fillStyle = '#343934';
    ctx.fillRect(left, bottom, width, 2);
    ctx.fillStyle = white;
    type(ctx, 32, 700);
    ctx.fillText(cover.date, left, cover.details ? 528 : 550);
    type(ctx, 32, 500);
    const [details = ''] = wrapText(cover.details, width, 1, measure).rows;
    ctx.fillText(details, left, 574);
    showDomain = measure(details) <= 425;
  }
  if (showDomain) {
    ctx.fillStyle = white;
    type(ctx, 26, 700);
    ctx.fillText('majmoo.nl', right - measure('majmoo.nl'), 574);
  }
  return canvas.encode('jpeg', 90);
}
