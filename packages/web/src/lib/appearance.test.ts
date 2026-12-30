// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/** What the app takes from the dashboard's `#omos=` hand-off, and what it must leave on the address. */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const store = new Map<string, string>();
let address: { pathname: string; search: string; hash: string };
let replaced: string[];

beforeEach(() => {
  store.clear();
  replaced = [];
  address = { pathname: '/students/', search: '?go=billing&open=bill-many', hash: '' };
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.stubGlobal('location', address);
  vi.stubGlobal('history', { replaceState: (_s: unknown, _t: string, url: string) => replaced.push(url) });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('document', { documentElement: { setAttribute: () => {}, style: { setProperty: () => {}, removeProperty: () => {} } } });
});
const omos = (look: object) => `omos=${Buffer.from(JSON.stringify(look)).toString('base64url')}`;

describe('the #omos= hand-off', () => {
  it('takes the theme and accent, ignores a wallpaper, and clears one saved by an older version', async () => {
    store.set('omos-prefs', JSON.stringify({ theme: 'dark', wallpaper: 'ocean', wallpaperImage: 'https://x.test/a.png' }));
    address.hash = `#${omos({ theme: 'light', accent: 'gold', wallpaper: 'sunset', wallpaperImage: 'https://x.test/b.png' })}`;
    (await import('./appearance')).hydrateAppearance();
    const saved = JSON.parse(store.get('omos-prefs')!) as Record<string, unknown>;
    expect(saved).toMatchObject({ theme: 'light', accent: 'gold' });
    expect(Object.keys(saved).filter((k) => k.startsWith('wallpaper'))).toEqual([]);
  });

  it('takes the style, also when somebody picked their own theme here, and nothing it does not know', async () => {
    const { hydrateAppearance, stopFollowing, fetchOmosAppearance } = await import('./appearance');
    const saved = () => JSON.parse(store.get('omos-prefs')!) as Record<string, unknown>;
    address.hash = `#${omos({ theme: 'light', s: 'plain' })}`;
    hydrateAppearance();
    expect(saved()).toMatchObject({ theme: 'light', style: 'plain' });
    stopFollowing();
    for (const [style, kept] of [['colorful', 'colorful'], ['neon', 'colorful'], ['plain', 'plain']]) {
      vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ theme: 'dark', style })));
      await fetchOmosAppearance();
      expect(saved()).toMatchObject({ theme: 'light', style: kept });
    }
  });

  it('leaves the jump link, and anything else in the hash', async () => {
    const { hydrateAppearance } = await import('./appearance');
    for (const look of [omos({ theme: 'light' }), 'omos=not-json']) {
      address.hash = `#a=1&${look}&b=2`;
      hydrateAppearance();
    }
    expect(replaced).toEqual(Array(2).fill('/students/?go=billing&open=bill-many#a=1&b=2'));
  });
});
