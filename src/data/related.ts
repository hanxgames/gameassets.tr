// "How to choose" notes on category and tag pages (src/i18n/landing/<lang>.json) and the related pages linked under them.
// Labels reuse titles that are already translated, so a new link here needs no new text.
import { ENGINES, SERIES, type EngineKey } from './site';
import { CATEGORIES } from './market';
import { activeTagSlugs, tagName } from './tags';
import { guidesFor, GUIDE_SLUGS } from './guides';
import { useT, href } from '../i18n';

const notes = import.meta.glob<Record<string, string>>('../i18n/landing/*.json', { eager: true, import: 'default' });
/** The note for a page id ("tag:horror", "cat:2d") in the page's language; empty when there is no translation. */
export const landingNote = (lang: string, id: string) => notes[`../i18n/landing/${lang}.json`]?.[id] ?? '';

const RELATED: Record<string, string[]> = {
  'tag:pixel-art': ['collections/3d-pixel', 'category/2d-art', 'tags/top-down', 'tags/platformer', 'guides/low-poly-vs-pixel-art'],
  'tag:low-poly': ['collections/low-poly', 'collections/japan', 'engines/unity', 'engines/godot', 'guides/low-poly-vs-pixel-art', 'guides/3d-file-formats'],
  'tag:horror': ['collections/halloween', 'tags/retro', 'category/audio', 'guides/mix-asset-packs'],
  'tag:winter': ['collections/christmas', 'tags/low-poly', 'tags/city', 'bundles'],
  'tag:fantasy': ['tags/rpg', 'tags/dungeon', 'collections/3d-pixel', 'guides/mix-asset-packs'],
  'tag:top-down': ['tags/rpg', 'tags/pixel-art', 'category/2d-art', 'guides/mix-asset-packs'],
  'tag:platformer': ['category/2d-art', 'tags/pixel-art', 'category/audio', 'guides/free-assets-game-jam'],
  'tag:rpg': ['tags/fantasy', 'tags/icons', 'tags/dungeon', 'collections/3d-pixel', 'category/ui'],
  'tag:city': ['collections/low-poly', 'collections/japan', 'tags/vehicles', 'engines/unity', 'engines/unreal'],
  'tag:icons': ['category/ui', 'tags/rpg', 'tags/vector', 'guides/asset-licenses'],
  'tag:retro': ['tags/pixel-art', 'tags/horror', 'category/audio', 'collections/3d-pixel'],
  'tag:sci-fi': ['tags/low-poly', 'category/3d-models', 'category/vfx', 'guides/mix-asset-packs'],
  'tag:dungeon': ['tags/fantasy', 'tags/rpg', 'collections/3d-pixel', 'engines/godot'],
  'tag:vehicles': ['tags/city', 'collections/low-poly', 'engines/unity', 'guides/3d-file-formats'],
  'tag:nature': ['tags/low-poly', 'tags/farm', 'collections/low-poly', 'guides/3d-file-formats'],
  'tag:farm': ['tags/cozy', 'tags/nature', 'collections/3d-pixel'],
  'tag:modular': ['tags/city', 'tags/dungeon', 'collections/low-poly', 'guides/mix-asset-packs'],
  'tag:props': ['tags/low-poly', 'tags/modular', 'category/3d-models', 'guides/3d-file-formats'],
  'tag:characters': ['category/3d-models', 'category/2d-art', 'tags/rpg', 'guides/3d-file-formats'],
  'tag:cute': ['tags/cozy', 'tags/casual', 'category/2d-art'],
  'tag:cozy': ['tags/cute', 'tags/farm', 'tags/winter'],
  'tag:cartoon': ['tags/low-poly', 'tags/casual', 'category/3d-models'],
  'tag:weapons': ['collections/low-poly', 'tags/sci-fi', 'guides/3d-file-formats'],
  'tag:cc0': ['free-assets', 'guides/asset-licenses', 'guides/free-assets-game-jam', 'tags/low-poly', 'tags/textures'],
  'tag:sprites': ['category/2d-art', 'tags/pixel-art', 'tags/tilesets', 'tags/characters', 'guides/low-poly-vs-pixel-art'],
  'tag:tilesets': ['tags/top-down', 'tags/platformer', 'tags/isometric', 'tags/sprites', 'category/2d-art'],
  'tag:textures': ['category/shaders-materials', 'tags/cc0', 'engines/blender', 'guides/mix-asset-packs'],
  'tag:sound-effects': ['category/audio', 'tags/music', 'tags/horror', 'guides/asset-licenses'],
  'tag:isometric': ['tags/tilesets', 'tags/city', 'category/2d-art', 'tags/top-down'],
  'cat:3d': ['tags/low-poly', 'tags/city', 'tags/characters', 'engines/unity', 'engines/godot', 'engines/unreal', 'engines/blender', 'guides/3d-file-formats'],
  'cat:2d': ['tags/pixel-art', 'tags/sprites', 'tags/tilesets', 'tags/top-down', 'tags/platformer', 'tags/icons', 'guides/low-poly-vs-pixel-art'],
  'cat:ui': ['tags/icons', 'tags/cursors', 'tags/minimalist', 'guides/asset-licenses'],
  'cat:audio': ['tags/sound-effects', 'tags/music', 'tags/horror', 'free-assets', 'guides/asset-licenses'],
  'cat:vfx': ['category/shaders-materials', 'tags/sci-fi', 'guides/mix-asset-packs'],
  'cat:shaders': ['tags/textures', 'category/vfx', 'category/3d-models', 'guides/mix-asset-packs'],
  'cat:fonts': ['category/ui', 'tags/retro', 'guides/asset-licenses'],
  'cat:tools': ['engines/unity', 'engines/godot', 'guides/free-assets-game-jam'],
  'col:low-poly': ['tags/low-poly', 'tags/city', 'tags/vehicles', 'guides/low-poly-vs-pixel-art', 'guides/3d-file-formats'],
  'col:3d-pixel': ['tags/pixel-art', 'tags/dungeon', 'tags/fantasy', 'guides/low-poly-vs-pixel-art'],
  'col:halloween': ['tags/horror', 'collections/low-poly', 'bundles'],
  'col:christmas': ['tags/winter', 'collections/low-poly', 'bundles'],
  'col:japan': ['tags/city', 'tags/low-poly', 'bundles'],
};

export interface RelatedLink { href: string; label: string }

/** Links under a landing page. Pages that do not exist right now (a tag below its pack minimum) are left out. */
export function relatedLinks(lang: string, id: string): RelatedLink[] {
  const t = useT(lang);
  const guides = guidesFor(lang);
  return (RELATED[id] ?? ['free-assets', 'guides/mix-asset-packs']).flatMap((p) => {
    const [kind, slug = ''] = p.split('/');
    const label =
      kind === 'tags' ? (activeTagSlugs.has(slug) ? t('tag.title', { name: tagName(slug, lang) }) : '')
      : kind === 'category' ? t(`catg.${CATEGORIES.find((c) => c.slug === slug)?.key}.title`)
      : kind === 'collections' && slug in SERIES ? t(`series.${slug}.title`)
      : kind === 'engines' && slug in ENGINES ? t(`engine.${slug as EngineKey}.title`)
      : kind === 'guides' && (GUIDE_SLUGS as readonly string[]).includes(slug) ? guides.find((g) => g.slug === slug)!.title
      : kind === 'free-assets' ? t('nav.free')
      : kind === 'bundles' ? t('footer.bundleDeals')
      : '';
    return label ? [{ href: href(lang, `/${p}/`), label }] : [];
  });
}
