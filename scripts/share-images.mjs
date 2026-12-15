#!/usr/bin/env node
/**
 * Share images for every pack, made before the build:
 *   public/share/<slug>-w.jpg  1200x630  (link previews on X, WhatsApp, Facebook... and a download)
 *   public/share/<slug>-t.jpg  1080x1350 (tall, for Instagram and stories)
 * Layout: GAMEASSETS.TR wordmark, the pack cover, its price and the creator's name.
 * No other text, so one image serves every language.
 *
 * Images are only redrawn when their inputs change (src/data/share.json keeps a hash per pack);
 * CI keeps public/share between runs with actions/cache.
 *
 *   node scripts/share-images.mjs          all packs
 *   node scripts/share-images.mjs --home   also redraw public/og/home.jpg
 */
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import opentype from 'opentype.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'share');
const MANIFEST = path.join(ROOT, 'src', 'data', 'share.json');
const VERSION = 3; // bump to redraw everything after a template change

const INK = '#143321';
const PAPER = '#f6efd9';
const LIME = '#9fdc3c';

const fontFile = (pkg, file) => path.join(ROOT, 'node_modules', '@fontsource', pkg, 'files', file);
const loadFont = async (f) => {
  const b = await readFile(f);
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
// Each family is a latin file plus its latin-ext file (Turkish and other accented letters); per character the first
// file that has the glyph wins.
const DISPLAY = [
  await loadFont(fontFile('big-shoulders-display', 'big-shoulders-display-latin-800-normal.woff')),
  await loadFont(fontFile('big-shoulders-display', 'big-shoulders-display-latin-ext-800-normal.woff')),
];
const BODY = [
  await loadFont(fontFile('golos-text', 'golos-text-latin-600-normal.woff')),
  await loadFont(fontFile('golos-text', 'golos-text-latin-ext-600-normal.woff')),
  await loadFont(fontFile('golos-text', 'golos-text-cyrillic-600-normal.woff')),
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function glyphs(family, str, size) {
  const out = [];
  for (const ch of str) {
    const font = family.find((f) => f.charToGlyphIndex(ch) > 0) || family[0];
    const g = font.charToGlyph(ch);
    out.push({ g, scale: size / font.unitsPerEm, adv: (g.advanceWidth || 0) * (size / font.unitsPerEm) });
  }
  return out;
}
const width = (family, str, size) => glyphs(family, str, size).reduce((n, x) => n + x.adv, 0);
/** Text as an SVG path, so the render needs no installed fonts. anchor: start | middle | end */
function text(family, str, x, y, size, fill, anchor = 'start') {
  const gs = glyphs(family, str, size);
  const w = gs.reduce((n, x) => n + x.adv, 0);
  let cx = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  let d = '';
  for (const { g, adv } of gs) {
    d += g.getPath(cx, y, size).toPathData(2);
    cx += adv;
  }
  return `<path d="${d}" fill="${fill}"/>`;
}
/** Largest size (down to min) at which the text fits in maxW. */
function fit(font, str, maxW, size, min) {
  let s = size;
  while (s > min && width(font, str, s) > maxW) s -= 2;
  return s;
}
/** Split a long name into at most two lines that fit. */
function lines(font, str, maxW, size) {
  if (width(font, str, size) <= maxW) return [str];
  const words = str.split(/\s+/);
  let a = '';
  for (let i = 0; i < words.length; i++) {
    const next = a ? `${a} ${words[i]}` : words[i];
    if (width(font, next, size) > maxW && a) return [a, words.slice(i).join(' ')];
    a = next;
  }
  return [str];
}

/** The site wordmark: GAME, ASSETS in a lime box, .TR. Returns svg and its width. */
function wordmark(x, y, size, centered = false) {
  const pad = size * 0.22;
  const gap = size * 0.16;
  const wGame = width(DISPLAY, 'GAME', size);
  const wAssets = width(DISPLAY, 'ASSETS', size);
  const wTr = width(DISPLAY, '.TR', size);
  const boxW = wAssets + pad * 1.7; // the last letter's side bearing already adds space on the right
  const total = wGame + gap + boxW + wTr + size * 0.04;
  const x0 = centered ? x - total / 2 : x;
  const base = y + size * 0.78;
  const bw = Math.max(3, size * 0.06);
  const svg = [
    text(DISPLAY, 'GAME', x0, base, size, PAPER),
    `<rect x="${x0 + wGame + gap}" y="${y - size * 0.06}" width="${boxW}" height="${size * 1.02}" fill="${LIME}" stroke="${PAPER}" stroke-width="${bw}"/>`,
    text(DISPLAY, 'ASSETS', x0 + wGame + gap + pad, base, size, INK),
    text(DISPLAY, '.TR', x0 + wGame + gap + boxW + size * 0.04, base, size, PAPER),
  ].join('');
  return { svg, w: total };
}

function priceParts(p) {
  const now = p.priceValue > 0 ? p.price : 'FREE';
  const was = p.originalPrice && p.originalPriceValue > p.priceValue ? p.originalPrice : '';
  return { now, was, free: !(p.priceValue > 0) };
}

/** Price pill (lime for free, paper otherwise) with the old price struck through beside it. */
function pricePill(p, cx, y, size, anchor = 'middle') {
  const { now, was, free } = priceParts(p);
  const padX = size * 0.55;
  const h = size * 1.55;
  const wNow = width(BODY, now, size);
  const pillW = wNow + padX * 2;
  const wasSize = size * 0.62;
  const wWas = was ? width(BODY, was, wasSize) + size * 0.5 : 0;
  const total = pillW + wWas;
  const x0 = anchor === 'middle' ? cx - total / 2 : cx;
  const out = [
    `<rect x="${x0}" y="${y}" width="${pillW}" height="${h}" rx="${h / 2}" fill="${free ? LIME : PAPER}"/>`,
    text(BODY, now, x0 + padX, y + h * 0.68, size, INK),
  ];
  if (was) {
    const wx = x0 + pillW + size * 0.5;
    const wy = y + h * 0.64;
    out.push(text(BODY, was, wx, wy, wasSize, PAPER));
    out.push(`<rect x="${wx}" y="${wy - wasSize * 0.32}" width="${width(BODY, was, wasSize)}" height="${Math.max(2, wasSize * 0.08)}" fill="${PAPER}"/>`);
  }
  return out.join('');
}

/** Cover with a paper frame and a lime offset shadow. */
function frame(x, y, w, h, b, shadow) {
  return `<rect x="${x - b + shadow}" y="${y - b + shadow}" width="${w + b * 2}" height="${h + b * 2}" fill="${LIME}"/>` +
    `<rect x="${x - b}" y="${y - b}" width="${w + b * 2}" height="${h + b * 2}" fill="${PAPER}"/>`;
}

async function coverBuffer(src) {
  if (!src) return null;
  if (src.startsWith('/')) return readFile(path.join(ROOT, 'public', src)).catch(() => null);
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((r) => setTimeout(r, 3000 * i));
    try {
      const res = await fetch(src, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; gameassets.tr build)' }, signal: AbortSignal.timeout(15000) });
      if (res.status === 429 || res.status >= 500) continue;
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch {
      // retry
    }
  }
  return null;
}

async function compose(W, H, svg, cover, box) {
  const layers = [];
  if (cover) {
    const img = await sharp(cover).resize(Math.round(box.w), Math.round(box.h), { fit: 'cover', position: 'centre' }).toBuffer();
    layers.push({ input: img, left: Math.round(box.x), top: Math.round(box.y) });
  }
  layers.push({ input: Buffer.from(svg.fg), left: 0, top: 0 });
  return sharp(Buffer.from(svg.bg)).composite(layers).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}

const svgDoc = (W, H, body, bg = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bg ? `<rect width="${W}" height="${H}" fill="${INK}"/>` : ''}${body}</svg>`;

async function tall(p, cover) {
  const W = 1080, H = 1350;
  const box = { x: 80, y: 240, w: 920, h: 760 };
  const wm = wordmark(W / 2, 82, fit(DISPLAY, 'GAME ASSETS .TR', 860, 104, 60), true);
  const nameSize = 64;
  const name = p.creator.toUpperCase();
  const ls = lines(DISPLAY, name, 900, fit(DISPLAY, name, 900, nameSize, 44));
  const nSize = ls.length > 1 ? 50 : fit(DISPLAY, name, 900, nameSize, 44);
  const nameSvg = ls.map((l, i) => text(DISPLAY, l, W / 2, 1262 + i * nSize * 0.95 - (ls.length - 1) * nSize * 0.45, nSize, PAPER, 'middle')).join('');
  const bg = svgDoc(W, H, frame(box.x, box.y, box.w, box.h, 12, 18));
  const fg = svgDoc(W, H, wm.svg + pricePill(p, W / 2, 1066, 44) + `<rect x="${W / 2 - 60}" y="1180" width="120" height="6" fill="${LIME}"/>` + nameSvg, false);
  return compose(W, H, { bg, fg }, cover, box);
}

async function wide(p, cover) {
  const W = 1200, H = 630;
  const box = { x: 56, y: 60, w: 640, h: 508 };
  const colX = 760, colW = 390;
  const wm = wordmark(colX, 76, fit(DISPLAY, 'GAME ASSETS .TR', colW, 60, 36));
  const name = p.creator.toUpperCase();
  const base = fit(DISPLAY, name, colW, 52, 34);
  const ls = lines(DISPLAY, name, colW, base);
  const nSize = ls.length > 1 ? 40 : base;
  const nameSvg = ls.map((l, i) => text(DISPLAY, l, colX, 530 - (ls.length - 1 - i) * nSize * 0.95, nSize, PAPER)).join('');
  const bg = svgDoc(W, H, frame(box.x, box.y, box.w, box.h, 10, 14));
  const fg = svgDoc(W, H, wm.svg + pricePill(p, colX, 270, 38, 'start') + `<rect x="${colX}" y="${440 - (ls.length - 1) * nSize * 0.95}" width="90" height="5" fill="${LIME}"/>` + nameSvg, false);
  return compose(W, H, { bg, fg }, cover, box);
}

/** Home link preview: the wordmark over four covers. */
async function home(covers) {
  const W = 1200, H = 630;
  const wm = wordmark(W / 2, 54, 92, true);
  const cw = 262, ch = 208, gap = 28;
  const x0 = (W - (cw * 4 + gap * 3)) / 2, y = 276;
  const frames = covers.map((_, i) => frame(x0 + i * (cw + gap), y, cw, ch, 8, 10)).join('');
  const layers = [];
  for (let i = 0; i < covers.length; i++) {
    if (!covers[i]) continue;
    layers.push({ input: await sharp(covers[i]).resize(cw, ch, { fit: 'cover' }).toBuffer(), left: Math.round(x0 + i * (cw + gap)), top: y });
  }
  const fg = svgDoc(W, H, wm.svg + `<rect x="${W / 2 - 70}" y="548" width="140" height="6" fill="${LIME}"/>`, false);
  layers.push({ input: Buffer.from(fg), left: 0, top: 0 });
  return sharp(Buffer.from(svgDoc(W, H, frames))).composite(layers).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}

async function packs() {
  const catalog = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
  const market = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'market.json'), 'utf8').catch(() => '{"creators":[],"packs":[]}'));
  const houseName = market.houseProfile?.name || 'HanX Games';
  const names = Object.fromEntries((market.creators || []).map((c) => [c.uid, c.name || c.handle]));
  const house = catalog.assets.map((a) => ({ slug: a.slug, cover: a.cover?.src, price: a.price, priceValue: a.priceValue, originalPrice: a.originalPrice, originalPriceValue: a.originalPriceValue, creator: houseName }));
  const houseSlugs = new Set(house.map((h) => h.slug));
  const community = (market.packs || [])
    .filter((p) => /^[a-z0-9][a-z0-9_-]{1,119}$/.test(p.id) && !houseSlugs.has(p.id))
    .map((p) => ({ slug: p.id, cover: p.cover?.src, price: p.free ? 'Free' : p.price, priceValue: p.priceValue || 0, originalPrice: p.originalPrice, originalPriceValue: p.originalPriceValue || 0, creator: names[p.creatorUid] || p.creatorName || '' }));
  return [...house, ...community];
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const old = JSON.parse(await readFile(MANIFEST, 'utf8').catch(() => '{}'));
  const only = process.env.SHARE_ONLY ? new Set(process.env.SHARE_ONLY.split(',')) : null; // testing: a few slugs
  const list = (await packs()).filter((p) => !only || only.has(p.slug));
  const next = {};
  let made = 0, kept = 0, failed = 0;
  const exists = (f) => access(f).then(() => true, () => false);
  for (const p of list) {
    const hash = createHash('sha1').update(JSON.stringify([VERSION, p.cover, p.price, p.priceValue, p.originalPrice, p.creator])).digest('hex').slice(0, 12);
    const fw = path.join(OUT, `${p.slug}-w.jpg`), ft = path.join(OUT, `${p.slug}-t.jpg`);
    if (old[p.slug] === hash && (await exists(fw)) && (await exists(ft))) { next[p.slug] = hash; kept++; continue; }
    const cover = await coverBuffer(p.cover);
    if (!cover) { failed++; continue; }
    try {
      await writeFile(fw, await wide(p, cover));
      await writeFile(ft, await tall(p, cover));
      next[p.slug] = hash;
      made++;
    } catch (e) {
      console.warn(`! ${p.slug}: ${e.message}`);
      failed++;
    }
  }
  await writeFile(MANIFEST, JSON.stringify(next));
  console.log(`✔ share images: ${made} drawn, ${kept} unchanged, ${failed} skipped`);

  if (process.argv.includes('--home')) {
    const pick = ['low-poly-christmas-neighborhood-pack', 'quaternius-downtown-city-megakit', 'kaykit-bits-bundle-2', 'chequered-ink-2d-platformer-pack'];
    const bySlug = Object.fromEntries(list.map((p) => [p.slug, p]));
    const picks = pick.map((s) => bySlug[s]).filter(Boolean).slice(0, 4);
    await writeFile(path.join(ROOT, 'public', 'og', 'home.jpg'), await home(await Promise.all(picks.map((p) => coverBuffer(p.cover)))));
    console.log('✔ og/home.jpg');
  }
}

main().catch((e) => {
  console.error('✗ share images failed:', e.message);
  process.exit(process.env.SHARE_OPTIONAL ? 0 : 1);
});
