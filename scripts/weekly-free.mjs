// Weekly "free game assets" roundup for X and Instagram.
// Reads src/data/market.json (run `npm run market` first for fresh data), picks the free packs published or
// updated in the last 7 days (newest first, up to 8; falls back to the newest free packs) and writes
// marketing/weekly/<date>/: 1080x1350 carousel slides (PNG, rendered with local headless Chrome) and post.md
// with the X post and the Instagram caption. Usage: node scripts/weekly-free.mjs [YYYY-MM-DD]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
const day = process.argv[2] || new Date().toISOString().slice(0, 10);
const end = Date.parse(`${day}T23:59:59Z`);
const start = end - 7 * 86400e3;
const market = JSON.parse(readFileSync(new URL('../src/data/market.json', import.meta.url), 'utf8'));
const creators = Object.fromEntries((market.creators || []).map((c) => [c.handle, c]));
const CAT = { '3d': '3D', '2d': '2D', ui: 'UI', audio: 'Audio', vfx: 'VFX', shaders: 'Shaders', fonts: 'Font', tools: 'Tool', games: 'Game' };

const free = market.packs.filter((p) => p.free && p.cover?.src).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
const inWeek = (p) => [p.createdAt, p.updatedAt].some((d) => { const t = Date.parse(d || ''); return t >= start && t <= end; });
let picks = free.filter(inWeek).filter((p) => p.category !== 'games');
const fresh = picks.length > 0;
if (!fresh) picks = free.filter((p) => p.category !== 'games');
picks = picks.slice(0, 8);
if (!picks.length) { console.log('No free packs to feature.'); process.exit(0); }

const out = new URL(`../marketing/weekly/${day}/`, import.meta.url);
mkdirSync(out, { recursive: true });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const range = `${fmt(start + 86400e3)} – ${fmt(end)}`;

const css = `@import url('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Golos+Text:wght@400;500;700&display=swap');
*{box-sizing:border-box;margin:0}html,body{width:1080px;height:1350px}
body{background:oklch(94% 0.040 85);color:oklch(20% 0.070 145);font-family:'Golos Text',sans-serif;padding:72px;display:flex;flex-direction:column;gap:36px}
.d{font:800 150px/.9 'Big Shoulders Display',sans-serif;text-transform:uppercase}
.d b{font-weight:inherit;background:oklch(82% 0.20 130);border:6px solid currentColor;padding:0 18px;display:inline-block;margin-top:14px}
.k{font:500 30px/1.3 'Golos Text';color:oklch(42% 0.050 145)}
.wm{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font:800 48px/1 'Big Shoulders Display';text-transform:uppercase}
.wm b{font-weight:inherit;background:oklch(82% 0.20 130);border:4px solid currentColor;padding:2px 10px 0}
.wm span{font:500 28px/1 'Golos Text';text-transform:none}
.img{width:936px;height:743px;border:6px solid currentColor;box-shadow:14px 14px 0 currentColor;background:#222 center/cover no-repeat}
.t{font:800 76px/1 'Big Shoulders Display';text-transform:uppercase;text-wrap:balance}
.row{display:flex;gap:16px;align-items:center;font:500 30px/1 'Golos Text'}
.chip{border:4px solid currentColor;padding:10px 18px;font-weight:700}
.free{background:oklch(82% 0.20 130)}
.n{margin-left:auto;font:800 44px/1 'Big Shoulders Display'}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}.img2{aspect-ratio:630/500;border:5px solid currentColor;box-shadow:8px 8px 0 currentColor;background:#222 center/cover no-repeat}
ol{padding-left:1.2em;font:500 34px/1.5 'Golos Text'}`;
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`;
const wm = `<div class="wm"><div>Game <b>Assets</b></div><span>gameassets.tr/free-assets</span></div>`;
const slides = [
  page(`<p class="k">${fresh ? range : 'Picked for you'}</p><h1 class="d">Free game assets<br><b>this week</b></h1><p class="k">${picks.length} free packs from independent creators. Swipe →</p><div class="grid">${picks.slice(0, 2).map((p) => `<div class="img2" style="background-image:url('${esc(p.cover.src)}')"></div>`).join('')}</div>${wm}`),
  ...picks.map((p, i) => page(`<div class="img" style="background-image:url('${esc(p.cover.src)}')"></div><h2 class="t">${esc(p.title)}</h2><div class="row"><span class="chip free">FREE</span><span class="chip">${CAT[p.category] || p.category}</span><span>by ${esc(p.creatorName)}</span><span class="n">${i + 1}/${picks.length}</span></div>${wm}`)),
  page(`<h1 class="d">Grab them<br><b>free</b></h1><ol>${picks.map((p) => `<li>${esc(p.title)}</li>`).join('')}</ol><p class="k">Every pack is free to download from its creator. Check each license before you ship.</p>${wm}`),
];

// Render with headless Chrome over the DevTools protocol.
const port = 9361;
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP || '/tmp'}/cdp-weekly-${Date.now()}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list;
for (let i = 0; i < 40 && !list; i++) { await sleep(250); list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1350, deviceScaleFactor: 1, mobile: false });
for (const [i, html] of slides.entries()) {
  await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(html).toString('base64') });
  await sleep(800);
  await send('Runtime.evaluate', { expression: "document.fonts.load('800 80px \"Big Shoulders Display\"').then(()=>document.fonts.ready).then(()=>Promise.all([...document.querySelectorAll('.img,.img2')].map(d=>new Promise(r=>{const u=d.style.backgroundImage.slice(5,-2);const im=new Image();im.onload=im.onerror=r;im.src=u;}))))", awaitPromise: true });
  await sleep(400);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(new URL(`slide-${String(i + 1).padStart(2, '0')}.png`, out), Buffer.from(shot.result.data, 'base64'));
}
ws.close(); proc.kill();

// Captions. Creator X handles come from their Game Assets profile when they set one.
const who = (p) => { const tw = creators[p.creatorHandle]?.twitter; return tw ? `@${String(tw).replace(/^@/, '')}` : p.creatorName; };
// Short pack names for X ("Cooked FX - 40 Free Game Effects (5 Themes)" -> "Cooked FX"), as many as fit in 280 characters.
const short = (t) => t.split(/\s[-–]\s|\s\(/)[0].trim();
const xText = (n) => [`Free game assets this week 🎁`, '', ...picks.slice(0, n).map((p) => `• ${short(p.title)} by ${who(p)}`), '', `${picks.length > n ? `+${picks.length - n} more → ` : 'All free packs → '}https://gameassets.tr/free-assets/`, '', '#gamedev #indiedev #gameassets'].join('\n');
const xLen = (t) => t.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length; // X counts every link as 23 characters
let nX = Math.min(4, picks.length);
while (nX > 1 && xLen(xText(nX)) > 280) nX--;
const x = xText(nX);
const ig = [`Free game assets this week 🎁 Swipe through ${picks.length} free packs from independent creators.`, '', ...picks.map((p, i) => `${i + 1}. ${p.title} (by ${p.creatorName})`), '', 'All free packs: gameassets.tr/free-assets (link in bio)', '', '#gamedev #indiedev #gameassets #freeassets #gamedevelopment #pixelart #lowpoly #unity #godot'].join('\n');
writeFileSync(new URL('post.md', out), `# Weekly free assets, ${day}\n\nSlides: ${slides.length} (slide-01.png … slide-${String(slides.length).padStart(2, '0')}.png)\n\n## X (attach slide-01.png, or slides 01-04)\n\n${x}\n\nCharacters (as X counts them): ${xLen(x)}\n\n## Instagram carousel caption\n\n${ig}\n`);
console.log(`Wrote ${slides.length} slides and post.md to marketing/weekly/${day}/ (${fresh ? 'this week' : 'fallback: newest free'})`);
