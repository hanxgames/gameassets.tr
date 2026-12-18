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
const BUNDLES_LIVE = new Set((JSON.parse(readFileSync(new URL('./src/data/catalog.json', import.meta.url), 'utf8')).bundles || []).map((b) => b.slug));
const CATALOG = new Set(JSON.parse(readFileSync(new URL('./src/data/catalog.json', import.meta.url), 'utf8')).assets.map((a) => a.slug));
const PREFIXES = ['', '/tr', '/de', '/fr', '/es', '/it', '/pt', '/pl', '/ru', '/ja', '/ko', '/zh', '/id', '/vi'];
// A pack the HanX account added from its dashboard ("hanx-games-<slug>") that the itch.io sync later put in the catalog
// is shown only under the catalog URL; its old dashboard URL redirects there instead of returning 404.
const MARKET = (() => { try { return JSON.parse(readFileSync(new URL('./src/data/market.json', import.meta.url), 'utf8')); } catch { return { packs: [] }; } })();
const HOUSE_DUPES = (MARKET.packs || [])
  .filter((p) => p.creatorHandle === 'hanx-games' && CATALOG.has(p.storeSlug) && p.id !== p.storeSlug)
  .map((p) => [p.id, p.storeSlug]);
// Third-party (community) pack and creator pages are indexed in English only: their other-language copies are thin
// (Search Console "crawled/discovered, not indexed"), so they carry noindex (Base enOnly) and stay out of the sitemap.
const EN_ONLY = new RegExp(
  '/(assets/(' + (MARKET.packs || []).map((p) => p.id).filter((id) => /^[a-z0-9_-]+$/.test(id) && !CATALOG.has(id)).join('|') +
  ')|creators/(' + (MARKET.creators || []).map((c) => c.handle).filter((h) => /^[a-z0-9-]+$/.test(h) && h !== 'hanx-games').join('|') + '))/$',
);
const LOCALE_PREFIX = new RegExp('^https://gameassets\\.tr/(' + PREFIXES.filter(Boolean).map((p) => p.slice(1)).join('|') + ')/');
const enOnlyPage = (url) => EN_ONLY.test(url);
const redirects = Object.fromEntries(
  [...Object.entries(RETIRED).filter(([from, to]) => !CATALOG.has(from) && CATALOG.has(to)), ...HOUSE_DUPES].flatMap(([from, to]) =>
    PREFIXES.map((p) => [`${p}/assets/${from}/`, { status: 301, destination: `${p}/assets/${to}/` }]),
  ).concat(
    Object.entries(RETIRED_BUNDLES).filter(([from]) => !BUNDLES_LIVE.has(from)).flatMap(([from, to]) =>
      PREFIXES.map((p) => [`${p}/bundles/${from}/`, { status: 301, destination: `${p}${to}` }]),
    ),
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
        item.lastmod = new Date().toISOString();
        if (enOnlyPage(item.url)) delete item.links;
        return item;
      },
    }),
  ],
});
