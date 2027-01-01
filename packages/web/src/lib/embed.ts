// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 OpenMasjid-Solutions
/**
 * The admin pages inside the OpenMasjidOS dashboard's own page: a frame under its top bar, on the masjid's network
 * only. The two windows are separate sites and talk only through the few messages below.
 *
 * A page that frames us is believed only when OUR SERVER names the same dashboard, and every message is checked again
 * as it comes. Nothing a message says is loaded as an address: `navigate` only picks one of our own pages.
 */
import { useEffect, useRef } from 'react';
import { focusManager } from '@tanstack/react-query';
import type { Look } from './appearance';
import { withBase } from './base';
import { opensSearch, typingIn } from './search';

const PARENT = 'oms-embed';
const DIRECT = 'oms-direct';

/** What the frame says of itself in the `#omos=` part of its address. Kept for this tab, because the address loses
 *  it and the page may reload. Only a claim: `joinFrame` decides. */
export function keepClaim(p: { embed?: unknown; parentOrigin?: unknown; directOrigin?: unknown }): void {
  if (p.embed !== 1 || typeof p.parentOrigin !== 'string') return;
  try {
    sessionStorage.setItem(PARENT, p.parentOrigin);
    sessionStorage.setItem(DIRECT, typeof p.directOrigin === 'string' ? p.directOrigin : '');
  } catch {
    /* storage refused: this visit is not framed */
  }
}

export const inAnyFrame = (): boolean => window.self !== window.top;

/** The dashboard this page says it is inside, still to be checked, or ''. */
export function claimed(): string {
  try {
    return inAnyFrame() ? (sessionStorage.getItem(PARENT) ?? '') : '';
  } catch {
    return '';
  }
}

/** The dashboard's origin when the claim is exactly the one our server names, else ''. */
export function trustedParent(claim: string, dashboard: string | null | undefined): string {
  if (!claim || !dashboard) return '';
  const os = new URL(dashboard);
  return claim === `https://${os.hostname}` || (os.protocol === 'https:' && claim === os.origin) ? claim : '';
}

/* ── What the rest of the app uses. Not framed, these do nothing. ── */

let framed = false;
let here = '/';
let post: ((type: string, more?: object) => void) | null = null;
const unsaved = new Set<object>();
let dirty = false;

/** Decides whether this is the dashboard's frame. Called while drawing, so that links drawn below already know. */
export function joinFrame(claim: string, dashboard: string | null | undefined): string {
  const os = trustedParent(claim, dashboard);
  framed = !!os;
  return os;
}

/** The app is on this page now (`pathOf`). */
export function report(path: string): void {
  if (path === here) return;
  here = path;
  post?.('route', { path });
}

function tellUnsaved(): void {
  if (!post || dirty === unsaved.size > 0) return;
  dirty = !dirty;
  post('unsaved', { dirty });
}

/** Something typed and not saved, until the returned function is called. */
export function holdUnsaved(): () => void {
  const it = {};
  unsaved.add(it);
  tellUnsaved();
  return () => {
    unsaved.delete(it);
    tellUnsaved();
  };
}

interface Draft {
  id: unknown;
  first: string;
}
/** Is this draft different from how it started? It starts again when it was empty, or is about another record. */
export function changed(kept: Draft | undefined, draft: unknown): { dirty: boolean; keep: Draft | undefined } {
  if (typeof draft === 'boolean') return { dirty: draft, keep: undefined };
  if (draft === null || draft === undefined) return { dirty: false, keep: undefined };
  const id = (draft as { id?: unknown }).id;
  const now = JSON.stringify(draft);
  const keep = kept && kept.id === id ? kept : { id, first: now };
  return { dirty: keep.first !== now, keep };
}

/** Tells the dashboard while any of these holds something unsaved: a draft as it is typed, or plain yes/no. */
export function useUnsaved(...drafts: unknown[]): void {
  const kept = useRef<(Draft | undefined)[]>([]);
  const all = drafts.map((d, i) => changed(kept.current[i], d));
  const any = all.some((d) => d.dirty);
  useEffect(() => {
    kept.current = all.map((d) => d.keep);
  });
  useEffect(() => (any ? holdUnsaved() : undefined), [any]);
}

/** This app's own address, for another device or a printed page: the frame's port lets only this admin in. */
export function directOrigin(): string {
  if (!framed) return window.location.origin;
  try {
    const said = sessionStorage.getItem(DIRECT) ?? '';
    const url = new URL(said);
    if (/^https?:$/.test(url.protocol) && url.origin === said && url.hostname === window.location.hostname) return said;
  } catch {
    /* not said: below */
  }
  // shortcut: the port docker-compose.yml publishes, wrong where OpenMasjidOS moved it, until it sends `directOrigin`.
  return `http://${window.location.hostname}:8360`;
}

/** A link our server built from the address we reached it by, made right for another device. */
export const shareable = (url: string): string =>
  framed && url.startsWith(`${window.location.origin}/`) ? directOrigin() + url.slice(window.location.origin.length) : url;

/** A printed document. Its QR code falls back to the address it was opened at, which is no use to a parent here. */
export const printable = (path: string): string => withBase(path) + (framed ? `?at=${encodeURIComponent(directOrigin())}` : '');

/* ── Kept open out of sight ── */

let shown = true;

/** Is anybody looking? No while the dashboard keeps us open behind another page. Whatever repeats by itself asks first. */
export const isVisible = (): boolean => shown && document.visibilityState === 'visible';

function show(visible: boolean): void {
  shown = visible;
  // Stops every `refetchInterval`. `undefined` and not `true`, which would count a hidden browser tab as seen.
  focusManager.setFocused(visible ? undefined : false);
}

/* ── The conversation ── */

export type FromDashboard = { type: 'navigate'; path: string } | { type: 'visibility'; visible: boolean } | ({ type: 'appearance' } & Look);

/** A message, if it is the dashboard's and one we know. */
export function readMessage(e: { origin: string; source: unknown; data: unknown }, os: string, parent: unknown): FromDashboard | null {
  if (!os || e.origin !== os || e.source !== parent) return null;
  const m = e.data as Record<string, unknown> | null;
  if (!m || typeof m !== 'object' || m.ns !== 'omos-embed' || m.v !== 1) return null;
  if (m.type === 'navigate') {
    return typeof m.path === 'string' && m.path.length <= 2048 && /^\/(?![/\\])[\x21-\x5b\x5d-\x7e]*$/.test(m.path) ? { type: 'navigate', path: m.path } : null;
  }
  if (m.type === 'visibility') return typeof m.visible === 'boolean' ? { type: 'visibility', visible: m.visible } : null;
  if (m.type !== 'appearance') return null;
  const word = (v: unknown) => (typeof v === 'string' && v.length <= 40 ? v : undefined);
  return { type: 'appearance', theme: word(m.theme), accent: word(m.accent), style: word(m.style) };
}

interface Handlers {
  /** Go to the page this address of ours names. */
  goTo: (pathname: string, search: string) => void;
  look: (look: Look) => void;
  /** May what was typed be lost? */
  mayLeave: () => boolean;
}

/** Joins the dashboard's page, and returns the way out of it. */
export function startBridge(win: Window, os: string, dashboard: string, on: Handlers): () => void {
  const { parent, document } = win;
  post = (type, more) => parent.postMessage({ ns: 'omos-embed', v: 1, type, ...more }, os);

  const onMessage = (e: MessageEvent) => {
    const m = readMessage(e, os, parent);
    if (m?.type === 'appearance') on.look(m);
    if (m?.type === 'visibility') show(m.visible);
    if (m?.type !== 'navigate' || m.path === here) return;
    if (unsaved.size > 0 && !on.mayLeave()) {
      post?.('route', { path: here }); // the dashboard already says the other address
      return;
    }
    const [pathname = '/', search] = m.path.split(/\?(.*)/s);
    here = m.path;
    on.goTo(pathname, search ? `?${search}` : '');
  };
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || (a.target && a.target !== '_self')) return;
    if (!/^https?:$/.test(a.protocol) || a.origin === win.location.origin) return;
    e.preventDefault();
    // The frame itself may only ever hold this app, so any other site is a tab of its own.
    if (a.origin === os || a.origin === new URL(dashboard).origin) post?.('open-os', { path: a.pathname + a.search });
    else win.open(a.href, '_blank', 'noopener,noreferrer');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || !opensSearch(e, typingIn(e.target))) return;
    e.preventDefault();
    post?.('search');
  };
  // The page going away takes what was typed with it.
  const onHide = () => void (dirty && post?.('unsaved', { dirty: false }));
  win.addEventListener('message', onMessage);
  document.addEventListener('click', onClick);
  win.addEventListener('keydown', onKey);
  win.addEventListener('pagehide', onHide);
  post('ready', { path: here });
  tellUnsaved();

  return () => {
    win.removeEventListener('message', onMessage);
    document.removeEventListener('click', onClick);
    win.removeEventListener('keydown', onKey);
    win.removeEventListener('pagehide', onHide);
    onHide();
    show(true);
    dirty = false;
    post = null;
  };
}
