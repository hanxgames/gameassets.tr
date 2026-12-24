// Tag landing pages (/tags/<slug>/): a fixed list of styles and themes people search for, each matching one or more
// store tags. A page is built only once at least MIN_PACKS listings carry the tag, so new tags switch on by themselves
// as creators add packs. Names are translated here; pack content itself stays in the creator's language.
import { listings, type Listing } from './market';

export const MIN_PACKS = 4;

type Names = Record<'en' | 'tr' | 'de' | 'es' | 'fr' | 'id' | 'it' | 'ja' | 'ko' | 'pl' | 'pt' | 'ru' | 'vi' | 'zh', string>;
interface TagDef { match: string[]; names: Names }

const n = (en: string, tr: string, de: string, es: string, fr: string, id: string, it: string, ja: string, ko: string, pl: string, pt: string, ru: string, vi: string, zh: string): Names =>
  ({ en, tr, de, es, fr, id, it, ja, ko, pl, pt, ru, vi, zh });

export const TAG_DEFS: Record<string, TagDef> = {
  'low-poly': { match: ['low-poly', 'lowpoly'], names: n('Low Poly', 'Low Poly', 'Low Poly', 'Low poly', 'Low poly', 'Low Poly', 'Low poly', 'ローポリ', '로우 폴리', 'Low poly', 'Low poly', 'Лоу-поли', 'Low poly', '低多边形') },
  'pixel-art': { match: ['pixel-art', 'pixel', '8-bit', '16x16', '32x32'], names: n('Pixel Art', 'Pixel Art', 'Pixel-Art', 'Pixel art', 'Pixel art', 'Pixel Art', 'Pixel art', 'ピクセルアート', '픽셀아트', 'Pixel art', 'Pixel art', 'Пиксель-арт', 'Pixel art', '像素风') },
  fantasy: { match: ['fantasy', 'medieval', 'magic'], names: n('Fantasy', 'Fantastik', 'Fantasy', 'Fantasía', 'Fantasy', 'Fantasi', 'Fantasy', 'ファンタジー', '판타지', 'Fantasy', 'Fantasia', 'Фэнтези', 'Giả tưởng', '奇幻') },
  props: { match: ['props'], names: n('Props', 'Dekor ve Obje', 'Props', 'Props', 'Props', 'Properti', 'Props', 'プロップ', '소품', 'Rekwizyty', 'Props', 'Пропсы', 'Đạo cụ', '道具摆件') },
  minimalist: { match: ['minimalist', 'minimal'], names: n('Minimalist', 'Minimalist', 'Minimalistisch', 'Minimalista', 'Minimaliste', 'Minimalis', 'Minimal', 'ミニマル', '미니멀', 'Minimalistyczne', 'Minimalista', 'Минимализм', 'Tối giản', '极简') },
  vehicles: { match: ['vehicles', 'cars', 'traffic'], names: n('Vehicle', 'Araç ve Trafik', 'Fahrzeug', 'Vehículos', 'Véhicules', 'Kendaraan', 'Veicoli', '乗り物', '차량', 'Pojazdy', 'Veículos', 'Транспорт', 'Phương tiện', '载具') },
  icons: { match: ['icons', 'inventory'], names: n('Icon', 'İkon', 'Icon', 'Iconos', 'Icônes', 'Ikon', 'Icone', 'アイコン', '아이콘', 'Ikony', 'Ícones', 'Иконки', 'Biểu tượng', '图标') },
  city: { match: ['city', 'buildings', 'roads', 'houses', 'urban'], names: n('City', 'Şehir', 'Stadt', 'Ciudad', 'Ville', 'Kota', 'Città', '街・都市', '도시', 'Miasto', 'Cidade', 'Город', 'Thành phố', '城市') },
  winter: { match: ['winter', 'snow', 'christmas'], names: n('Winter', 'Kış', 'Winter', 'Invierno', 'Hiver', 'Musim Dingin', 'Inverno', '冬', '겨울', 'Zima', 'Inverno', 'Зима', 'Mùa đông', '冬季') },
  horror: { match: ['horror', 'spooky', 'halloween', 'psx'], names: n('Horror', 'Korku', 'Horror', 'Terror', 'Horreur', 'Horor', 'Horror', 'ホラー', '호러', 'Horror', 'Terror', 'Хоррор', 'Kinh dị', '恐怖') },
  cute: { match: ['cute', 'kawaii'], names: n('Cute', 'Sevimli', 'Niedlich', 'Cute', 'Mignon', 'Imut', 'Carino', 'かわいい', '귀여운', 'Urocze', 'Fofo', 'Милые', 'Dễ thương', '可爱') },
  rpg: { match: ['rpg'], names: n('RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG', 'RPG') },
  casual: { match: ['casual'], names: n('Casual Game', 'Casual Oyun', 'Casual-Game', 'Juegos casuales', 'Jeu casual', 'Game Kasual', 'Giochi casual', 'カジュアルゲーム', '캐주얼 게임', 'Gry casualowe', 'Jogos casuais', 'Казуальные игры', 'Game casual', '休闲游戏') },
  platformer: { match: ['platformer'], names: n('Platformer', 'Platform Oyunu', 'Platformer', 'Plataformas', 'Plateformer', 'Platformer', 'Platform', 'プラットフォーマー', '플랫포머', 'Platformówki', 'Plataforma', 'Платформер', 'Platformer', '平台跳跃') },
  vector: { match: ['vector', 'svg'], names: n('Vector', 'Vektör', 'Vektor', 'Vectoriales', 'Vectoriels', 'Vektor', 'Vettoriali', 'ベクター', '벡터', 'Wektorowe', 'Vetoriais', 'Векторные', 'Vector', '矢量') },
  'top-down': { match: ['top-down'], names: n('Top-Down', 'Kuşbakışı', 'Top-Down', 'Vista cenital', 'Vue de dessus', 'Top-Down', 'Top-down', '見下ろし型', '탑다운', 'Widok z góry', 'Top-down', 'Вид сверху', 'Góc nhìn từ trên', '俯视角') },
  'sci-fi': { match: ['science-fiction', 'sci-fi', 'cyberpunk', 'space'], names: n('Sci-Fi', 'Bilim Kurgu', 'Sci-Fi', 'Ciencia ficción', 'Science-fiction', 'Fiksi Ilmiah', 'Fantascienza', 'SF', 'SF', 'Sci-fi', 'Ficção científica', 'Научная фантастика', 'Khoa học viễn tưởng', '科幻') },
  nature: { match: ['nature', 'trees', 'forest'], names: n('Nature', 'Doğa', 'Natur', 'Naturaleza', 'Nature', 'Alam', 'Natura', '自然', '자연', 'Natura', 'Natureza', 'Природа', 'Thiên nhiên', '自然') },
  cozy: { match: ['cozy'], names: n('Cozy', 'Cozy', 'Cozy', 'Cozy', 'Cozy', 'Cozy', 'Cozy', 'コージー', '코지', 'Cozy', 'Cozy', 'Уютные', 'Cozy', '治愈系') },
  retro: { match: ['retro', 'psx', '8-bit'], names: n('Retro', 'Retro', 'Retro', 'Retro', 'Rétro', 'Retro', 'Retrò', 'レトロ', '레트로', 'Retro', 'Retrô', 'Ретро', 'Retro', '复古') },
  characters: { match: ['characters', 'character'], names: n('Character', 'Karakter', 'Charakter', 'Personajes', 'Personnages', 'Karakter', 'Personaggi', 'キャラクター', '캐릭터', 'Postacie', 'Personagens', 'Персонажи', 'Nhân vật', '角色') },
  cursors: { match: ['cursors', 'mouse'], names: n('Cursor', 'İmleç', 'Cursor', 'Cursores', 'Curseurs', 'Kursor', 'Cursori', 'カーソル', '커서', 'Kursory', 'Cursores', 'Курсоры', 'Con trỏ', '光标') },
  weapons: { match: ['weapons', 'weapon', 'guns'], names: n('Weapon', 'Silah', 'Waffen', 'Armas', 'Armes', 'Senjata', 'Armi', '武器', '무기', 'Broń', 'Armas', 'Оружие', 'Vũ khí', '武器') },
  farm: { match: ['farm', 'farming'], names: n('Farming', 'Çiftlik', 'Farm', 'Granja', 'Ferme', 'Pertanian', 'Fattoria', '農場', '농장', 'Farma', 'Fazenda', 'Ферма', 'Nông trại', '农场') },
  modular: { match: ['modular'], names: n('Modular', 'Modüler', 'Modular', 'Modulares', 'Modulaires', 'Modular', 'Modulari', 'モジュラー', '모듈형', 'Modułowe', 'Modulares', 'Модульные', 'Dạng module', '模块化') },
  cartoon: { match: ['cartoon', 'toon', 'stylized'], names: n('Cartoon', 'Çizgi Film', 'Cartoon', 'Cartoon', 'Cartoon', 'Kartun', 'Cartoon', 'トゥーン', '카툰', 'Kreskówkowe', 'Cartoon', 'Мультяшные', 'Hoạt hình', '卡通') },
  dungeon: { match: ['dungeon', 'dungeon-crawler'], names: n('Dungeon', 'Zindan', 'Dungeon', 'Mazmorras', 'Donjon', 'Dungeon', 'Dungeon', 'ダンジョン', '던전', 'Lochy', 'Masmorra', 'Подземелья', 'Hầm ngục', '地牢') },
  music: { match: ['music', 'soundtrack', 'loop'], names: n('Game Music', 'Oyun Müziği', 'Spielmusik', 'Música para juegos', 'Musique de jeu', 'Musik Game', 'Musica per giochi', 'ゲーム音楽', '게임 음악', 'Muzyka do gier', 'Música para jogos', 'Музыка для игр', 'Nhạc game', '游戏音乐') },
  cc0: { match: ['cc0'], names: n('CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0', 'CC0') },
  sprites: { match: ['sprites', 'sprite', 'spritesheet'], names: n('2D Sprite', '2D Sprite', '2D-Sprite', 'Sprites 2D', 'Sprites 2D', 'Sprite 2D', 'Sprite 2D', '2Dスプライト', '2D 스프라이트', 'Sprite’y 2D', 'Sprites 2D', '2D спрайты', 'Sprite 2D', '2D 精灵图') },
  tilesets: { match: ['tileset', 'tilesets', 'tilemap', 'tiles'], names: n('Tileset', 'Tileset', 'Tileset', 'Tilesets', 'Tilesets', 'Tileset', 'Tileset', 'タイルセット', '타일셋', 'Tilesety', 'Tilesets', 'Тайлсеты', 'Tileset', '瓦片集') },
  textures: { match: ['textures', 'texture', 'seamless'], names: n('Texture', 'Doku', 'Textur', 'Texturas', 'Textures', 'Tekstur', 'Texture', 'テクスチャ', '텍스처', 'Tekstury', 'Texturas', 'Текстуры', 'Texture', '纹理') },
  'sound-effects': { match: ['sound-effects', 'sfx', 'sound-effect'], names: n('Sound Effect', 'Ses Efekti', 'Soundeffekt', 'Efectos de sonido', 'Effets sonores', 'Efek Suara', 'Effetti sonori', '効果音', '효과음', 'Efekty dźwiękowe', 'Efeitos sonoros', 'Звуковые эффекты', 'Hiệu ứng âm thanh', '音效') },
  isometric: { match: ['isometric'], names: n('Isometric', 'İzometrik', 'Isometrisch', 'Isométricos', 'Isométrique', 'Isometrik', 'Isometrici', 'アイソメトリック', '아이소메트릭', 'Izometryczne', 'Isométricos', 'Изометрия', 'Isometric', '等距') },
};

const isFree = (a: Listing) => !a.priceValue;
const tagsOf = (a: Listing) => new Set((a.tags as string[]).map((t) => t.toLowerCase()));

/** Listings for a tag, most recently published first. */
export function inTag(slug: string): Listing[] {
  const def = TAG_DEFS[slug];
  if (!def) return [];
  return listings
    .filter((a) => { const s = tagsOf(a); return def.match.some((m) => s.has(m)); })
    .sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
}

/** Tags with enough packs for their own page, largest first. */
export const activeTags = Object.keys(TAG_DEFS)
  .map((slug) => ({ slug, list: inTag(slug) }))
  .filter((t) => t.list.length >= MIN_PACKS)
  .sort((a, b) => b.list.length - a.list.length)
  .map((t) => ({ slug: t.slug, count: t.list.length, free: t.list.filter(isFree).length }));

export const activeTagSlugs = new Set(activeTags.map((t) => t.slug));
export const tagName = (slug: string, lang: string) => (TAG_DEFS[slug]?.names as Record<string, string>)[lang] ?? TAG_DEFS[slug]?.names.en ?? slug;

/** The tag page a raw store tag belongs to, if that page exists. */
export function tagPageFor(raw: string) {
  const r = raw.toLowerCase();
  return activeTags.find((t) => TAG_DEFS[t.slug].match.includes(r))?.slug;
}

/** Free listings, newest first, plus the ones published or updated in the last 7 days (relative to build time). */
export function freeListings(now = Date.now()) {
  const all = listings.filter(isFree).sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')));
  const week = now - 7 * 86400e3;
  const fresh = all.filter((a) => Date.parse(String(a.published || '')) >= week || Date.parse(String(a.updated || '')) >= week);
  return { all, fresh };
}
