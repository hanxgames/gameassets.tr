#!/usr/bin/env node
/**
 * Reads the public marketplace data (creators, packs, view/click stats) from
 * Firestore and writes src/data/market.json for the static build.
 *
 *   npm run market            (runs before every build in CI)
 *   MARKET_OPTIONAL=1 ...     keep going with the previous file if Firestore is unreachable
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FIREBASE } from '../src/data/firebase.config.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'src', 'data', 'market.json');
// FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 reads the local emulator instead (testing).
const EMU = process.env.FIRESTORE_EMULATOR_HOST;
const BASE = `${EMU ? `http://${EMU}` : 'https://firestore.googleapis.com'}/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;

function value(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(value);
  if ('mapValue' in v) return fields(v.mapValue.fields || {});
  return null;
}
const fields = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, value(v)]));

async function list(collection) {
  const out = [];
  let token = '';
  do {
    const url = `${BASE}/${collection}?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${collection}: HTTP ${res.status} ${await res.text()}`);
    const j = await res.json();
    for (const d of j.documents || []) out.push({ id: d.name.split('/').pop(), ...fields(d.fields || {}) });
    token = j.nextPageToken || '';
  } while (token);
  return out;
}

// Creators without an uploaded avatar get the one from their public store profile, read at build time.
// The store rate-limits bursts (429), so requests run one at a time and retry with a growing pause.
async function storeAvatar(user) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 4000 * attempt));
    try {
      const res = await fetch(`https://itch.io/profile/${encodeURIComponent(user)}`, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; gameassets.tr build)' },
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 429 || res.status >= 500) continue;
      if (!res.ok) return '';
      return avatarFrom(await res.text());
    } catch {
      // network hiccup: retry
    }
  }
  console.warn(`! avatar for ${user} not fetched`);
  return '';
}

function avatarFrom(html) {
  const tag = (html.match(/<img[^>]*class="avatar"[^>]*>/) || [])[0] || '';
  const src = (tag.match(/src="(https:\/\/img\.itch\.zone\/[^"]+)"/) || [])[1] || '';
  return src.replace(/&amp;/g, '&');
}

// Some free packs have no checkout: their /purchase page is a 404 and the files download from the store page itself.
// Only a clear 404 switches the button; a rate limit (429) or network error is retried with a growing pause.
async function checkoutStatus(url) {
  let status = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 4000 * attempt));
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; gameassets.tr build)' }, signal: AbortSignal.timeout(10000) }).catch(() => null);
    await res?.body?.cancel().catch(() => {});
    status = res?.status ?? 0;
    if (status && status !== 429 && status < 500) break;
  }
  return status;
}
async function fixFreeLinks(packs) {
  const queue = packs.filter((p) => p.free && /^https:\/\/[a-z0-9_-]+\.itch\.io\//.test(p.buyUrl || '') && p.storeUrl);
  let fixed = 0;
  const unchecked = [];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let p; (p = queue.shift()); ) {
        const status = await checkoutStatus(p.buyUrl);
        if (status === 404) { p.buyUrl = p.storeUrl; fixed++; }
        else if (status !== 200) unchecked.push(`${p.id} (${status || 'no answer'})`);
      }
    }),
  );
  if (fixed) console.log(`✔ ${fixed} free packs without a checkout now link to their store page`);
  if (unchecked.length) console.warn(`! ${unchecked.length} free pack checkouts not checked: ${unchecked.join(', ')}`);
}

async function main() {
  const [creators, packs, stats, overrides] = await Promise.all([list('creators'), list('packs'), list('stats'), list('houseOverrides')]);
  const today = Math.floor(Date.now() / 864e5);
  const sumDays = (d = {}, days, key) =>
    Object.entries(d).reduce((n, [k, v]) => (Number(k) > today - days ? n + (Number(v?.[key]) || 0) : n), 0);
  const statMap = Object.fromEntries(
    stats.map((s) => [s.id, { v: s.v || 0, c: s.c || 0, v7: sumDays(s.d, 7, 'v'), c7: sumDays(s.d, 7, 'c'), c30: sumDays(s.d, 30, 'c') }]),
  );
  const publicCreators = creators
    .filter((c) => c.handle && !c.house && c.status !== 'banned' && c.status !== 'suspended')
    .map((c) => ({
      uid: c.id,
      handle: c.handle,
      name: c.displayName || c.handle,
      bio: c.bio || '',
      website: c.website || '',
      twitter: c.twitter || '',
      avatar: c.avatar || '',
      verified: Boolean(c.verified),
      featured: Boolean(c.featured),
      createdAt: c.createdAt || null,
    }));
  // The house account (HanX Games) is shown from the built-in catalog, but the packs it adds from its dashboard and
  // its profile text are public like any creator's.
  const houseDocs = creators.filter((c) => c.house && c.handle && c.status !== 'banned' && c.status !== 'suspended');
  const houseProfile = houseDocs[0]
    ? { name: houseDocs[0].displayName || '', bio: houseDocs[0].bio || '', website: houseDocs[0].website || '', twitter: houseDocs[0].twitter || '' }
    : null;
  const live = new Set([...publicCreators, ...houseDocs.map((c) => ({ uid: c.id }))].map((c) => c.uid));
  const publicPacks = packs
    .filter((p) => p.status === 'published' && !p.ownerHidden && !p.storeMissing && live.has(p.ownerUid))
    .map(({ ownerUid, adminNote, refreshedAt, storeMissing, ownerHidden, status, ...p }) => ({ ...p, creatorUid: ownerUid }));
  // Packs that disappeared from their store: astro.config.mjs sends their old address to the creator's page.
  const handleOf = new Map(publicCreators.map((c) => [c.uid, c.handle]));
  const gone = packs
    .filter((p) => p.status === 'published' && p.storeMissing && !p.ownerHidden && handleOf.has(p.ownerUid))
    .map((p) => ({ id: p.id, handle: handleOf.get(p.ownerUid) }));
  await fixFreeLinks(publicPacks);
  const storeUserOf = (c) =>
    creators.find((d) => d.id === c.uid)?.storeUser || packs.find((p) => p.ownerUid === c.uid && p.storeUser)?.storeUser || '';
  const missing = publicCreators.filter((c) => !c.avatar && storeUserOf(c));
  for (const c of missing) {
    c.avatar = await storeAvatar(storeUserOf(c));
    await new Promise((r) => setTimeout(r, 700));
  }
  // The house studio's avatar comes from its store profile too (catalog.json "profile").
  if (houseProfile) {
    const catalog = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
    const houseUser = houseDocs[0].storeUser || (String(catalog.profile || '').match(/^https:\/\/([a-z0-9_-]+)\.itch\.io/) || [])[1];
    if (houseUser) houseProfile.avatar = await storeAvatar(houseUser);
  }
  const houseHidden = overrides.filter((o) => o.hidden === true).map((o) => o.id);
  const data = { fetchedAt: new Date().toISOString(), creators: publicCreators, packs: publicPacks, gone, stats: statMap, houseHidden, houseProfile };
  await writeFile(OUT, JSON.stringify(data, null, 1));
  console.log(`✔ market.json: ${publicCreators.length} creators (${publicCreators.filter((c) => c.avatar).length} with avatar), ${publicPacks.length} packs, ${gone.length} gone from their store, ${stats.length} stat docs`);
}

main().catch(async (e) => {
  console.error('✗ market fetch failed:', e.message);
  if (process.env.MARKET_OPTIONAL) {
    const prev = await readFile(OUT, 'utf8').catch(() => null);
    if (!prev) await writeFile(OUT, JSON.stringify({ fetchedAt: null, creators: [], packs: [], stats: {}, houseHidden: [] }));
    process.exit(0);
  }
  process.exit(1);
});
