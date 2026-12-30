// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
// Ported verbatim from OpenMasjidOS packages/ui/src/lib/prefs.ts @ c4d309f (v0.40.0) — keep structurally identical for re-sync (CLAUDE.md §15). See packages/web/PORTED_FROM_OPENMASJIDOS.md
/**
 * Platform-only presentation preferences, persisted per-browser in
 * localStorage. NONE of this is masjid/prayer config (CLAUDE.md §13). Exposed to
 * React via useSyncExternalStore so changes apply live everywhere.
 */
import { useSyncExternalStore } from 'react';
import i18n from './i18n';

export interface Prefs {
  theme: 'dark' | 'light' | 'system';
  accent: string;
  /** Colorful: each app's own color and raised cards. Plain: neutral. Only the staff pages differ (styles/console.css). */
  style: 'colorful' | 'plain';
  dashboardName: string;
  language: string;
  showSplash: boolean;
  pinnedApps: string[];
  /** Show the glass clock widget on the dashboard. */
  showClock: boolean;
  /** 24-hour clock when true, else 12-hour. */
  clock24h: boolean;
  /** IANA time zone for the clock; "" = the device's local zone. */
  timezone: string;
}

const KEY = 'omos-prefs';

const DEFAULTS: Prefs = {
  theme: 'dark',
  accent: 'cyan',
  style: 'colorful',
  dashboardName: '',
  language: 'en',
  showSplash: true,
  pinnedApps: [],
  showClock: true,
  clock24h: false,
  timezone: '',
};

/**
 * THE FIVE ACCENTS, AND EACH ONE CARRIES ITS OWN INK.
 *
 * `onPrimary` is not decoration and it is not optional (OpenMasjid app UI/UX spec §3: "Set the ink in
 * the same breath as the fill, or don't set either"). It was MISSING here until 0.52.0-dev.18, and the
 * consequence was measured rather than guessed: in the LIGHT theme the stylesheet's ink is `#FFFFFF`,
 * because light's own primary is a deep blue. Swapping in a bright accent while leaving that ink put
 * white on gold at **1.67:1** — and teal 1.86, sky 2.14, violet 2.72. Four of the five accents, on
 * every filled button in the app, under AA's 4.5 and under even the 3.0 for large text.
 *
 * Dark was unharmed because its ink is already near-black; that is exactly why the bug was invisible
 * to anybody developing in the default theme.
 */
export const ACCENTS: Record<string, { label: string; primary: string; hover: string; subtle: string; onPrimary: string }> = {
  cyan: { label: 'Cyan', primary: '#22D3EE', hover: '#67E8F9', subtle: 'rgba(34,211,238,0.12)', onPrimary: '#00131C' },
  teal: { label: 'Teal', primary: '#2DD4BF', hover: '#5EEAD4', subtle: 'rgba(45,212,191,0.12)', onPrimary: '#00201B' },
  sky: { label: 'Sky', primary: '#38BDF8', hover: '#7DD3FC', subtle: 'rgba(56,189,248,0.12)', onPrimary: '#001B2E' },
  violet: { label: 'Violet', primary: '#A78BFA', hover: '#C4B5FD', subtle: 'rgba(167,139,250,0.14)', onPrimary: '#190B3D' },
  gold: { label: 'Gold', primary: '#FBBF24', hover: '#FCD34D', subtle: 'rgba(251,191,36,0.14)', onPrimary: '#2B1B00' },
};

const RTL_LANGS = new Set(['ar', 'ur']);

// ── side effects ────────────────────────────────────────────────────────────
export function applyAccent(id: string): void {
  const el = document.documentElement;
  const a = ACCENTS[id];
  el.setAttribute('data-accent', a ? id : 'cyan'); // what styles/console.css reads
  if (!a || id === 'cyan') {
    // Back to whatever the stylesheet says for this theme — fill AND ink together, or the next line
    // leaves one of the pair overridden and the other not.
    el.style.removeProperty('--color-primary');
    el.style.removeProperty('--color-primary-hover');
    el.style.removeProperty('--color-primary-subtle');
    el.style.removeProperty('--color-btn');
    el.style.removeProperty('--color-btn-hover');
    el.style.removeProperty('--color-on-primary');
    return;
  }
  el.style.setProperty('--color-primary', a.primary);
  el.style.setProperty('--color-primary-hover', a.hover);
  el.style.setProperty('--color-primary-subtle', a.subtle);
  el.style.setProperty('--color-btn', a.primary);
  el.style.setProperty('--color-btn-hover', a.hover);
  // THE INK, in the same breath as the fill. See the ACCENTS table for what leaving it out measured.
  el.style.setProperty('--color-on-primary', a.onPrimary);
}

export function applyTheme(theme: Prefs['theme']): void {
  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : theme;
  document.documentElement.setAttribute('data-theme', resolved);
}

export function applyStyle(style: Prefs['style']): void {
  document.documentElement.setAttribute('data-style', style === 'plain' ? 'plain' : 'colorful');
}

export function applyLanguage(lang: string): void {
  document.documentElement.setAttribute('lang', lang);
  document.documentElement.setAttribute('dir', RTL_LANGS.has(lang) ? 'rtl' : 'ltr');
  void i18n.changeLanguage(lang);
}

// ── store ───────────────────────────────────────────────────────────────────
function load(): Prefs {
  try {
    // There are no wallpapers any more: dropping the old names here clears a saved picture on the next save.
    const { wallpaper: _w, wallpaperImage: _i, ...saved } = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Prefs> & Record<string, unknown>;
    return { ...DEFAULTS, ...saved };
  } catch {
    return { ...DEFAULTS };
  }
}

let state: Prefs = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode — just won't persist */
  }
}
function emit() {
  for (const l of listeners) l();
}

export const prefsStore = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  patch(part: Partial<Prefs>) {
    state = { ...state, ...part };
    persist();
    if (part.accent !== undefined) applyAccent(state.accent);
    if (part.theme !== undefined) applyTheme(state.theme);
    if (part.style !== undefined) applyStyle(state.style);
    if (part.language !== undefined) applyLanguage(state.language);
    emit();
  },
  togglePin(id: string) {
    const pinned = state.pinnedApps.includes(id)
      ? state.pinnedApps.filter((x) => x !== id)
      : [...state.pinnedApps, id];
    state = { ...state, pinnedApps: pinned };
    persist();
    emit();
  },
  pin(id: string) {
    if (state.pinnedApps.includes(id)) return;
    state = { ...state, pinnedApps: [...state.pinnedApps, id] };
    persist();
    emit();
  },
  /** Replace the pinned order (drag-to-reorder in the dock). The caller passes
   *  the full intended order. */
  setPins(ids: string[]) {
    state = { ...state, pinnedApps: ids };
    persist();
    emit();
  },
  /** Apply all persisted side effects on first load. */
  hydrate() {
    applyAccent(state.accent);
    applyTheme(state.theme);
    applyStyle(state.style);
    applyLanguage(state.language);
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (state.theme === 'system') applyTheme('system');
    });
  },
};

export function usePrefs(): Prefs {
  return useSyncExternalStore(prefsStore.subscribe, prefsStore.get, prefsStore.get);
}
