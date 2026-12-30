// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The OpenMasjidOS dashboard's look, fetched server to server (CLAUDE.md §15). Two readers: the same-origin
 * relay every open tab polls, and the page itself, which carries the last known look so a direct visit is
 * drawn in the right theme from the first frame rather than flashing dark and then changing.
 *
 * No secrets, and no data about anybody: a theme, an accent and a style.
 */
import { config } from '../config';

/** Short, so many tabs polling do not each cost an outbound call. */
const TTL_MS = 10_000;
let cache: { at: number; body: Record<string, unknown> } | null = null;
let inFlight: Promise<Record<string, unknown>> | null = null;

/** The platform's current look, or {} when it cannot be asked. Never throws. */
export function fetchAppearance(): Promise<Record<string, unknown>> {
  if (!config.omosBaseUrl) return Promise.resolve({}); // standalone — nothing to inherit
  if (cache && Date.now() - cache.at < TTL_MS) return Promise.resolve(cache.body);
  return (inFlight ??= ask().finally(() => (inFlight = null)));
}

async function ask(): Promise<Record<string, unknown>> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(`${config.omosBaseUrl}/api/public/appearance`, { signal: ctrl.signal, redirect: 'error' });
    if (!res.ok) return {};
    const body = (await res.json()) as unknown;
    if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
    cache = { at: Date.now(), body: body as Record<string, unknown> };
    return cache.body;
  } catch {
    return {}; // platform offline / slow
  } finally {
    clearTimeout(t); // AFTER the body read so the 4s deadline bounds the whole exchange
  }
}

export interface InlineLook {
  theme?: 'dark' | 'light' | 'system';
  accent?: string;
  style?: 'colorful' | 'plain';
}

/** The parts worth having before first paint, each checked: this is written into a page. */
export function inlineLook(body: Record<string, unknown>): InlineLook {
  const word = (v: unknown) => (typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : undefined);
  const theme = word(body.theme);
  return {
    ...(theme === 'dark' || theme === 'light' || theme === 'system' ? { theme } : {}),
    ...(word(body.accent) ? { accent: word(body.accent) } : {}),
    ...(body.style === 'colorful' || body.style === 'plain' ? { style: body.style } : {}),
  };
}

/**
 * Applies the look before the stylesheet's first paint. `omos-follow-appearance` and `omos-prefs` are the keys
 * lib/appearance.ts and lib/prefs.ts write: somebody who picked their own theme here keeps it. The style is
 * always OpenMasjidOS's.
 */
const BOOT = `(function(l){var d=document.documentElement,p={},own=0;try{p=JSON.parse(localStorage.getItem('omos-prefs'))||{};own=localStorage.getItem('omos-follow-appearance')==='0'}catch(e){}window.__OMOS_LOOK__=l;d.setAttribute('data-style',(l.style||p.style)==='plain'?'plain':'colorful');var t=(!own&&l.theme)||p.theme||'dark';if(t==='system')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.setAttribute('data-theme',t==='light'?'light':'dark')})`;

/** The SPA shell for one request: its mount prefix, and the last look we know. */
export function renderShell(rawIndex: string, base: string): string {
  void fetchAppearance(); // for the next visit; this one is never held up by the platform
  const look = JSON.stringify(inlineLook(cache?.body ?? {}));
  return rawIndex.replace(
    '<head>',
    () => `<head>\n    <base href="${base}/">\n    <script>window.__OMOS_BASE__=${JSON.stringify(base)};${BOOT}(${look})</script>`,
  );
}

export function _setAppearanceForTest(body: Record<string, unknown> | null): void {
  cache = body ? { at: Date.now(), body } : null;
}
