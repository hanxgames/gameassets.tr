// Guides: long-form help pages. English is the source (guides/en.json); each locale file holds the same keys, and any
// guide missing from a locale falls back to English. Slugs stay English in every language.
import en from './guides/en.json';

export interface GuideSection { h: string; p?: string[]; ul?: string[] }
export interface Guide { slug: string; title: string; short: string; description: string; lead: string; sections: GuideSection[]; related: string[]; cover: string; audience: 'devs' | 'creators'; minutes: number }

type Raw = Omit<Guide, 'slug' | 'audience' | 'minutes'>;
const files = import.meta.glob<Record<string, Raw>>('./guides/*.json', { eager: true, import: 'default' });

/** Display order on the hub. */
export const GUIDE_SLUGS = ['where-to-get-game-assets', 'free-assets-game-jam', 'asset-licenses', '3d-file-formats', 'low-poly-vs-pixel-art', 'mix-asset-packs', 'sell-game-assets'] as const;
const PUBLISHED: Record<string, string> = { 'where-to-get-game-assets': '2026-12-22' };
const UPDATED: Record<string, string> = { '3d-file-formats': '2026-12-22' };
export const guidePublished = (slug: string) => PUBLISHED[slug] ?? '2026-11-28';
export const guideUpdated = (slug: string) => UPDATED[slug] ?? guidePublished(slug);
const CREATOR_GUIDES = new Set(['sell-game-assets']);
const CJK = new Set(['ja', 'zh', 'ko']);

function minutes(lang: string, g: Raw) {
  const text = [g.lead, ...g.sections.flatMap((s) => [s.h, ...(s.p ?? []), ...(s.ul ?? [])])].join(' ').replace(/\]\([^)]*\)/g, ']');
  const units = CJK.has(lang) ? text.replace(/\s/g, '').length / 450 : text.split(/\s+/).length / 210;
  return Math.max(2, Math.round(units));
}

export function guidesFor(lang: string): Guide[] {
  const local = files[`./guides/${lang}.json`] ?? {};
  return GUIDE_SLUGS.map((slug) => {
    const g = (local[slug] ?? (en as Record<string, Raw>)[slug]) as Raw;
    return { ...g, slug, audience: CREATOR_GUIDES.has(slug) ? 'creators' : 'devs', minutes: minutes(local[slug] ? lang : 'en', g) };
  });
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Inline markdown used in guide text: [text](/path/) links (locale-prefixed) and **bold**. */
export function inline(s: string, L: (p: string) => string) {
  return esc(s)
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, (_, text, p) => `<a href="${L(p)}">${text}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
export const sectionId = (i: number) => `s${i + 1}`;
