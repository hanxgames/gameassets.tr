/**
 * itch.io's two official doors for other websites, both used from the visitor's browser:
 *  - OAuth sign-in (https://itch.io/docs/api/oauth): proves which store a creator owns
 *  - the public data.json behind its JavaScript API (https://itch.io/docs/api/javascript): price, sale, images, tags
 */
/** Public ID of the "GameAssets.tr" OAuth app; the same values are in functions/itch-account.js. */
export const ITCH_CLIENT_ID = 'ef6633759f8968bd379acbaf2a484771';
export const ITCH_REDIRECT_URI = 'https://gameassets.tr/dashboard/';

/** A pack's public data, or null when the page is gone or itch.io does not answer. */
export async function readGameData(url: string): Promise<any | null> {
  const m = String(url).trim().match(/^https?:\/\/([a-z0-9][a-z0-9_-]*)\.itch\.io\/([a-z0-9][a-z0-9_-]*)/i);
  if (!m) return null;
  try {
    const res = await fetch(`https://${m[1]}.itch.io/${m[2]}/data.json`.toLowerCase(), { credentials: 'omit', signal: AbortSignal.timeout(10000) });
    const data = res.ok ? await res.json() : null;
    return data?.id ? data : null;
  } catch {
    return null;
  }
}
