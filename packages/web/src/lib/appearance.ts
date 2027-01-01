// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
// Adapted from OpenMasjidDonations web/src/prefs.ts appearance-sync (same-org AGPL, CLAUDE.md §15) —
// the CONSUMER side of the OS Fabric appearance layer. Kept SEPARATE from the verbatim-ported
// lib/prefs.ts so that file stays structurally identical to OpenMasjidOS upstream and re-syncable.
/**
 * Inherit the OpenMasjidOS dashboard's appearance (light/dark + accent). Two hand-offs:
 *   1. the `#omos=…` base64url fragment the OS adds when an admin opens us from the LAN dashboard
 *      (one-shot, applied before first paint, then cleared from the URL);
 *   2. live sync: poll our own same-origin relay (GET /api/public/appearance → the server fetches the
 *      platform) every 45s + on window focus, so a theme change in the OS reaches an open portal tab.
 * A manual theme change in-app turns following OFF (stopFollowing) so we stop overriding the user's
 * choice; opening again from the dashboard re-adopts. Colorful or plain has no switch here, so it always
 * follows. Presentation only — the `#omos` fragment is attacker-craftable, so we read theme/accent/style
 * and NOTHING security-relevant.
 */
import { useEffect } from 'react';
import { prefsStore } from './prefs';
import type { Prefs } from './prefs';
import { withBase } from './base';
import { isVisible, keepClaim } from './embed';

const FOLLOW_KEY = 'omos-follow-appearance';

function following(): boolean {
  try {
    return localStorage.getItem(FOLLOW_KEY) !== '0'; // default: follow the OS
  } catch {
    return true;
  }
}
function setFollowing(v: boolean): void {
  try {
    localStorage.setItem(FOLLOW_KEY, v ? '1' : '0');
  } catch {
    /* private mode — the in-memory default is already "follow" */
  }
}

/** A manual appearance change in-app: stop letting the OS override the user's choice. */
export function stopFollowing(): void {
  setFollowing(false);
}

const THEME_VALUES: readonly string[] = ['system', 'dark', 'light'];
function normTheme(v: unknown): Prefs['theme'] {
  return THEME_VALUES.includes(String(v)) ? (v as Prefs['theme']) : 'system';
}

export interface Look {
  theme?: string;
  accent?: string;
  style?: string;
}
interface OmosAppearance extends Look {
  embed?: unknown;
  /** What the fragment calls `style`. */
  s?: string;
}

/** Map the OS appearance payload to a prefs patch — theme, accent and style only. NOT language (this app owns
 *  its own i18n), and not a wallpaper: an older OpenMasjidOS still sends one, and it is ignored. */
function appearancePatch(p: OmosAppearance): Partial<Prefs> {
  const out: Partial<Prefs> = {};
  const style = p.style ?? p.s;
  if (style === 'colorful' || style === 'plain') out.style = style;
  if (!following()) return out;
  if (p.theme != null) out.theme = normTheme(p.theme);
  if (typeof p.accent === 'string') out.accent = p.accent;
  return out;
}

/** Read + clear the `#omos=…` fragment (base64url JSON). Returns null when absent/invalid. */
function readOmosFragment(): OmosAppearance | null {
  const m = typeof location !== 'undefined' ? location.hash.match(/[#&]omos=([^&]*)/) : null;
  if (!m) return null;
  // Only our part of the hash goes: the path, the query (a jump link) and anything else in the hash stay.
  const rest = location.hash.slice(1).split('&').filter((p) => p && !p.startsWith('omos=')).join('&');
  history.replaceState(null, '', location.pathname + location.search + (rest ? `#${rest}` : ''));
  try {
    let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    b64 += '='.repeat((4 - (b64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as OmosAppearance;
  } catch {
    return null;
  }
}

/** Apply the one-shot OS hand-off fragment (if present) on first load, before paint. Call right
 *  after prefsStore.hydrate(). A fragment means the app was opened from the dashboard → adopt its
 *  look and (re)enable following. */
export function hydrateAppearance(): void {
  const omos = readOmosFragment();
  if (!omos) {
    // A direct visit: the page itself carries the last look the server knew (http/appearance.ts), which is
    // what stops a light dashboard's app flashing dark until the first poll answers.
    const look = (window as { __OMOS_LOOK__?: OmosAppearance }).__OMOS_LOOK__;
    if (look) prefsStore.patch(appearancePatch(look));
    return;
  }
  setFollowing(true);
  keepClaim(omos);
  prefsStore.patch(appearancePatch(omos));
}

/** The dashboard we are framed in says how it looks as it changes, so its word is newer than any poll's. */
let told = false;
export function adoptLook(look: Look): void {
  told = true;
  setFollowing(true);
  prefsStore.patch(appearancePatch(look));
}

/** One-shot pull of the OS's current appearance via our same-origin relay. */
export async function fetchOmosAppearance(): Promise<void> {
  if (told) return;
  try {
    const res = await fetch(withBase('/api/public/appearance'), { credentials: 'omit' });
    if (!res.ok) return;
    const look = (await res.json()) as OmosAppearance;
    if (!told) prefsStore.patch(appearancePatch(look));
  } catch {
    /* platform offline — keep the current look (the #omos fragment, if any, already themed us) */
  }
}

/** Live-sync the OS appearance while embedded: poll every 45s while it can be seen, and on window focus. */
export function useOmosAppearanceSync(embedded: boolean): void {
  useEffect(() => {
    if (!embedded) return;
    void fetchOmosAppearance();
    const iv = window.setInterval(() => void (isVisible() && fetchOmosAppearance()), 45_000);
    const onFocus = () => void fetchOmosAppearance();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener('focus', onFocus);
    };
  }, [embedded]);
}
