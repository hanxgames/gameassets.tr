/**
 * "Connect with itch.io": OAuth authorization code flow with PKCE (https://itch.io/docs/api/oauth).
 * itch.io itself tells us which store the signed-in person owns and which projects are in it.
 * The access token is used once, right here, and revoked. It is never stored or logged.
 */
import { decode, isStoreImage, USER_RE } from './store.js';

const API = 'https://api.itch.io';
/** Public ID of the "GameAssets.tr" OAuth app; the same values are in src/data/itch.ts. */
const CLIENT_ID = 'ef6633759f8968bd379acbaf2a484771';
const REDIRECT_URI = 'https://gameassets.tr/dashboard/';
const UA = 'Mozilla/5.0 (compatible; GameAssetsTr/1.0; +https://gameassets.tr)';

async function api(path, { token, form } = {}) {
  const res = await fetch(API + path, {
    method: form ? 'POST' : 'GET',
    headers: { 'user-agent': UA, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: form ? new URLSearchParams(form) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const e = new Error(`itch.io API ${path}: HTTP ${res.status}`);
    e.code = res.status;
    throw e;
  }
  return res.json();
}

const text = (v, max) => decode(String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, max);
const storePath = (url) => String(url || '').toLowerCase().match(/^https?:\/\/([a-z0-9][a-z0-9_-]*)\.itch\.io(?:\/([a-z0-9][a-z0-9_-]*))?\/?$/);

/** Swaps the one-time code for the store's name, picture and published projects. */
export async function readAccount(code, verifier) {
  const { access_token: token } = await api('/oauth/token', {
    form: { grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: REDIRECT_URI, client_id: CLIENT_ID },
  });
  try {
    const { user } = await api('/profile', { token });
    const storeUser = (storePath(user?.url) || [])[1] || '';
    if (!USER_RE.test(storeUser)) throw new Error('itch.io API /profile: no store address');
    // Projects the person can edit in somebody else's store come along too; only their own store counts.
    // The answer also holds earnings and download numbers: those are dropped here.
    const { games } = await api('/profile/games', { token });
    const list = (Array.isArray(games) ? games : [])
      .map((g) => ({ g, path: storePath(g.url) }))
      .filter(({ g, path }) => g.published && path?.[1] === storeUser && path[2])
      .slice(0, 500)
      .map(({ g, path }) => ({
        slug: path[2],
        title: text(g.title, 80),
        short: text(g.short_text, 200),
        cover: isStoreImage(g.cover_url) ? g.cover_url : '',
        published: Number.isNaN(Date.parse(g.published_at)) ? null : new Date(g.published_at).toISOString(),
      }));
    return { storeUser, name: text(user.display_name || user.username, 60) || storeUser, avatar: isStoreImage(user.cover_url) ? user.cover_url : '', games: list };
  } finally {
    await api('/oauth/revoke', { form: { token, client_id: CLIENT_ID } }).catch(() => {});
  }
}
