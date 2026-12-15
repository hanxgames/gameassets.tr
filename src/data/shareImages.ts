/**
 * Packs that have share images in public/share (drawn by scripts/share-images.mjs before the build).
 * src/data/share.json lists them; without it (a local build that skipped the script) nothing is linked.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

// From the project root: at build time import.meta.url points into the bundle, not src/data.
let made: Record<string, string> = {};
try {
  made = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'data', 'share.json'), 'utf8'));
} catch {
  made = {};
}

export function shareImages(slug: string): { wide: string; tall: string } | null {
  return made[slug] ? { wide: `/share/${slug}-w.jpg`, tall: `/share/${slug}-t.jpg` } : null;
}
