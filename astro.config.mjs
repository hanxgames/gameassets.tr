// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';

// itch.io'dan kalkan paketlerin eski adresleri (Search Console 404) → yerine geçen paket; her dil öneki için yönlendirme sayfası
// Katalogda hâlâ duran paket için yönlendirme üretilmez (sayfasıyla çakışmasın): itch'ten kalkan paket retired.json'a önceden
// eklenebilir, günlük eşitleme onu katalogdan düşürünce yönlendirme kendiliğinden devreye girer.
const RETIRED_ALL = JSON.parse(readFileSync(new URL('./src/data/retired.json', import.meta.url), 'utf8'));
const RETIRED = RETIRED_ALL.assets;
// Removed bundles (old /bundles/<slug>/ URLs) → collection or replacement page; skipped while the bundle still exists
const RETIRED_BUNDLES = RETIRED_ALL.bundles || {};
const CATALOG_JSON = JSON.parse(readFileSync(new URL('./src/data/catalog.json', import.meta.url), 'utf8'));
const BUNDLES_LIVE = new Set((CATALOG_JSON.bundles || []).map((b) => b.slug));
const CATALOG = new Set(CATALOG_JSON.assets.map((a) => a.slug));
const PREFIXES = ['', '/tr', '/de', '/fr', '/es', '/it', '/pt', '/pl', '/ru', '/ja', '/ko', '/zh', '/id', '/vi'];
// A pack the HanX account added from its dashboard ("hanx-games-<slug>") that the itch.io sync later put in the catalog
// is shown only under the catalog URL; its old dashboard URL redirects there instead of returning 404.
const MARKET = (() => { try { return JSON.parse(readFileSync(new URL('./src/data/market.json', import.meta.url), 'utf8')); } catch { return { packs: [] }; } })();
const HOUSE_DUPES = (MARKET.packs || [])
  .filter((p) => p.creatorHandle === 'hanx-games' && CATALOG.has(p.storeSlug) && p.id !== p.storeSlug)
  .map((p) => [p.id, p.storeSlug]);
// A community pack that its creator took down from the store has no page any more: its address goes to the creator's page,
// with the rest of their packs. If it comes back to the store, it leaves this list and gets its own page again.
const MARKET_IDS = new Set((MARKET.packs || []).map((p) => p.id));
const GONE = (MARKET.gone || [])
  .filter((p) => /^[a-z0-9_-]+$/.test(p.id) && !MARKET_IDS.has(p.id) && !CATALOG.has(p.id) && !RETIRED[p.id])
  .filter((p) => (MARKET.creators || []).some((c) => c.handle === p.handle));
// Third-party (community) pack and creator pages are indexed in English only: their other-language copies are thin
// (Search Console "crawled/discovered, not indexed"), so they carry noindex (Base enOnly) and stay out of the sitemap.
const EN_ONLY = new RegExp(
  '/(assets/(' + (MARKET.packs || []).map((p) => p.id).filter((id) => /^[a-z0-9_-]+$/.test(id) && !CATALOG.has(id)).join('|') +
  ')|creators/(' + (MARKET.creators || []).map((c) => c.handle).filter((h) => /^[a-z0-9-]+$/.test(h) && h !== 'hanx-games').join('|') + '))/$',
);
// Sitemap dates and pictures. lastmod says when a page really changed (a date that moves on every build is ignored by search
// engines): packs use their store update, everything else CONTENT_REV. Raise CONTENT_REV when page texts or templates change.
const CONTENT_REV = '2026-12-24T00:00:00.000Z';
const newest = (...d) => d.filter(Boolean).map((x) => new Date(x).toISOString()).sort().pop();
const PACK_INFO = new Map([
  ...(MARKET.packs || []).map((p) => [p.id, p]),
  ...CATALOG_JSON.assets.map((a) => [a.slug, a]),
].map(([id, p]) => [id, {
  lastmod: newest(p.updated, p.published, p.createdAt, CONTENT_REV),
  img: [...new Set([p.cover, ...(p.screenshots || [])].map((s) => s && s.src).filter((s) => s && s.startsWith('/')))].slice(0, 8)
    .map((src) => ({ url: 'https://gameassets.tr' + src })), // pictures hosted here only
}]));
const NEWEST_PACK = newest(...[...PACK_INFO.values()].map((p) => p.lastmod));
const LISTING = /^https:\/\/gameassets\.tr\/([a-z]{2}\/)?((assets|free-assets|creators)\/|(category|tags|engines|collections|creators)\/[^/]+\/)?$/;
const LOCALE_PREFIX = new RegExp('^https://gameassets\\.tr/(' + PREFIXES.filter(Boolean).map((p) => p.slice(1)).join('|') + ')/');
const enOnlyPage = (url) => EN_ONLY.test(url);
const redirects = Object.fromEntries(
  [...Object.entries(RETIRED).filter(([from, to]) => !CATALOG.has(from) && CATALOG.has(to)), ...HOUSE_DUPES].flatMap(([from, to]) =>
    PREFIXES.map((p) => [`${p}/assets/${from}/`, { status: 301, destination: `${p}/assets/${to}/` }]),
  ).concat(
    Object.entries(RETIRED_BUNDLES).filter(([from]) => !BUNDLES_LIVE.has(from)).flatMap(([from, to]) =>
      PREFIXES.map((p) => [`${p}/bundles/${from}/`, { status: 301, destination: `${p}${to}` }]),
    ),
    GONE.flatMap(({ id, handle }) => PREFIXES.map((p) => [`${p}/assets/${id}/`, { status: 301, destination: `${p}/creators/${handle}/` }])),
  ),
);

export default defineConfig({
  site: 'https://gameassets.tr',
  trailingSlash: 'always',
  redirects,
  build: { format: 'directory', inlineStylesheets: 'auto' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404') && !page.includes('/dashboard/') && !(enOnlyPage(page) && LOCALE_PREFIX.test(page)),
      changefreq: 'weekly',
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', tr: 'tr', de: 'de', fr: 'fr', es: 'es', it: 'it', pt: 'pt-BR', pl: 'pl', ru: 'ru', ja: 'ja', ko: 'ko', zh: 'zh-Hans', id: 'id', vi: 'vi' },
      },
      serialize(item) {
        if (item.url === 'https://gameassets.tr/') item.priority = 1.0;
        else if (item.url.includes('/assets/') || item.url.includes('/bundles/') || item.url.includes('/category/')) item.priority = 0.9;
        else item.priority = 0.7;
        const pack = PACK_INFO.get(item.url.match(/\/assets\/([^/]+)\/$/)?.[1]);
        item.lastmod = pack ? pack.lastmod : LISTING.test(item.url) ? NEWEST_PACK : CONTENT_REV;
        if (pack?.img.length) item.img = pack.img;
        if (enOnlyPage(item.url)) delete item.links;
        return item;
      },
    }),
  ],
});
